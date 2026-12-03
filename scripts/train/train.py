"""LoRA fine-tuning of Whisper on the training manifest (#158).

    python -m scripts.train.train DATA OUT [--steps 200] [--base openai/whisper-large-v3-turbo]
                                           [--rank 16] [--batch 8] [--accum 2] [--lr 1e-4] [--eval 50]

DATA holds `train.jsonl` and the audio (scripts.train.build_training_manifest). OUT gets the adapter
(`adapter/`), a log line per step (`log.jsonl`: step, loss, seconds, GPU memory) and `summary.json`.
The run can be stopped and started again: it continues from the last saved adapter.

Each sample is trained under its own language token (`token` in the manifest), task "transcribe", no
timestamps. Only the LoRA weights on the attention projections learn; the base model stays frozen.
"""
from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path

SEED = 158
TARGETS = ["q_proj", "k_proj", "v_proj", "out_proj"]
MAX_LABELS = 448


def read_manifest(data: Path) -> list[dict]:
    return [json.loads(l) for l in (data / "train.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]


def hold_out(rows: list[dict], n: int, seed: int = SEED) -> tuple[list[dict], list[dict]]:
    """A small check set taken from the training rows, the same every time, with every language in it.
    It only shows whether the loss falls; real scoring is scripts.benchmark.evaluate on the test sets."""
    by_lang: dict[str, list[dict]] = {}
    for r in rows:
        by_lang.setdefault(r["lang"], []).append(r)
    held: list[dict] = []
    for lang in sorted(by_lang):
        pool = sorted(by_lang[lang], key=lambda r: r["id"])
        random.Random(f"{seed}-{lang}").shuffle(pool)
        held += pool[:max(1, n // len(by_lang))]
    used = {p for r in held for p in r.get("parts", [])} | {r["id"] for r in held}
    train = [r for r in rows if r["id"] not in used and not used & set(r.get("parts", []))]
    return train, held


def batches(rows: list[dict], size: int, seed: int = SEED):
    """Endless batches; every pass over the data is shuffled anew."""
    rng, epoch = random.Random(seed), 0
    while True:
        order = list(rows)
        rng.shuffle(order)
        for i in range(0, len(order) - size + 1, size):
            yield epoch, order[i:i + size]
        epoch += 1


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("data", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--base", default="openai/whisper-large-v3-turbo")
    ap.add_argument("--steps", type=int, default=200)
    ap.add_argument("--rank", type=int, default=16)
    ap.add_argument("--batch", type=int, default=8)
    ap.add_argument("--accum", type=int, default=2)
    ap.add_argument("--lr", type=float, default=1e-4)
    ap.add_argument("--warmup", type=int, default=20)
    ap.add_argument("--eval", type=int, default=50, help="check the held-out loss every N steps")
    ap.add_argument("--held", type=int, default=64)
    a = ap.parse_args()

    import soundfile as sf
    import torch
    from peft import LoraConfig, PeftModel, get_peft_model
    from transformers import WhisperForConditionalGeneration, WhisperProcessor

    torch.manual_seed(SEED)
    proc = WhisperProcessor.from_pretrained(a.base)
    tok = proc.tokenizer
    model = WhisperForConditionalGeneration.from_pretrained(a.base, torch_dtype=torch.float32)
    model.config.forced_decoder_ids = None
    model.generation_config.forced_decoder_ids = None
    model.gradient_checkpointing_enable()
    model.config.use_cache = False
    adapter, state = a.out / "adapter", a.out / "state.json"
    done = json.loads(state.read_text())["step"] if state.exists() else 0
    if done:
        model = PeftModel.from_pretrained(model, adapter, is_trainable=True)
    else:
        model = get_peft_model(model, LoraConfig(r=a.rank, lora_alpha=2 * a.rank, lora_dropout=0.05,
                                                 target_modules=TARGETS, bias="none"))
    model.to("cuda")
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)

    train, held = hold_out(read_manifest(a.data), a.held)

    def collate(rows: list[dict]) -> dict:
        audio = [sf.read(str(a.data / r["audio"]), dtype="float32")[0] for r in rows]
        feats = proc.feature_extractor(audio, sampling_rate=16000, return_tensors="pt").input_features
        labels = []
        for r in rows:
            tok.set_prefix_tokens(language=r["token"], task="transcribe", predict_timestamps=False)
            # the model puts the start token in front itself, so it must not be in the labels too
            labels.append(tok(r["text"]).input_ids[1:MAX_LABELS])
        width = max(map(len, labels))
        lab = torch.full((len(labels), width), -100, dtype=torch.long)
        for i, ids in enumerate(labels):
            lab[i, :len(ids)] = torch.tensor(ids)
        return {"input_features": feats.to("cuda"), "labels": lab.to("cuda")}

    def held_loss() -> float:
        model.eval()
        total, n = 0.0, 0
        with torch.no_grad(), torch.autocast("cuda", dtype=torch.float16):
            for i in range(0, len(held), a.batch):
                total += model(**collate(held[i:i + a.batch])).loss.item()
                n += 1
        model.train()
        return round(total / max(n, 1), 4)

    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=a.lr, weight_decay=0.0)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1.0, (s + 1) / a.warmup) * max(0.0, 1 - s / max(a.steps, 1)))
    for _ in range(done):
        sched.step()
    scaler = torch.amp.GradScaler("cuda")
    a.out.mkdir(parents=True, exist_ok=True)
    log = (a.out / "log.jsonl").open("a", encoding="utf-8")

    def note(**kw) -> None:
        log.write(json.dumps(kw) + "\n")
        log.flush()
        print(json.dumps(kw), flush=True)

    if not done:
        note(step=0, held_loss=held_loss(), trainable=trainable, train=len(train), held=len(held))
    gen = batches(train, a.batch, SEED + done)
    model.train()
    torch.cuda.reset_peak_memory_stats()
    started = time.time()
    for step in range(done + 1, a.steps + 1):
        t0, loss_sum = time.time(), 0.0
        for _ in range(a.accum):
            _, rows = next(gen)
            with torch.autocast("cuda", dtype=torch.float16):
                loss = model(**collate(rows)).loss / a.accum
            scaler.scale(loss).backward()
            loss_sum += loss.item()
        scaler.unscale_(opt)
        torch.nn.utils.clip_grad_norm_([p for p in model.parameters() if p.requires_grad], 1.0)
        scaler.step(opt)
        scaler.update()
        opt.zero_grad(set_to_none=True)
        sched.step()
        entry = {"step": step, "loss": round(loss_sum, 4), "secs": round(time.time() - t0, 2),
                 "gpu_gb": round(torch.cuda.max_memory_allocated() / 2**30, 2)}
        if step % a.eval == 0 or step == a.steps:
            entry["held_loss"] = held_loss()
            model.save_pretrained(adapter)
            state.write_text(json.dumps({"step": step}))
        note(**entry)
    lines = [json.loads(l) for l in (a.out / "log.jsonl").read_text().splitlines()]
    steps = [l for l in lines if l.get("secs")]
    summary = {"base": a.base, "steps": a.steps, "rank": a.rank, "batch": a.batch * a.accum,
               "trainable_params": trainable, "device": torch.cuda.get_device_name(0),
               "secs_per_step": round(sum(l["secs"] for l in steps) / max(len(steps), 1), 2),
               "gpu_gb_peak": max((l["gpu_gb"] for l in steps), default=None),
               "held_loss": [(l["step"], l["held_loss"]) for l in lines if "held_loss" in l],
               "minutes": round((time.time() - started) / 60, 1)}
    (a.out / "summary.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
