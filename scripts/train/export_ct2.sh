#!/usr/bin/env bash
# Needs ctranslate2 >= 4.9 with transformers >= 4.56 (the converter and older transformers disagree).
# Merge a LoRA adapter into its base model and convert it for faster-whisper (CTranslate2, INT8).
#   scripts/train/export_ct2.sh OUT_DIR_OF_TRAIN [BASE]      -> OUT/merged/ and OUT/ct2-int8/
set -euo pipefail
OUT=$1; BASE=${2:-openai/whisper-large-v3-turbo}
python - "$OUT" "$BASE" <<'PY'
import sys
from peft import PeftModel
from transformers import WhisperForConditionalGeneration, WhisperProcessor, WhisperTokenizerFast
out, base = sys.argv[1], sys.argv[2]
model = PeftModel.from_pretrained(WhisperForConditionalGeneration.from_pretrained(base), f"{out}/adapter").merge_and_unload()
model.save_pretrained(f"{out}/merged")
WhisperProcessor.from_pretrained(base).save_pretrained(f"{out}/merged")
WhisperTokenizerFast.from_pretrained(base).save_pretrained(f"{out}/merged")   # tokenizer.json, which faster-whisper reads
PY
ct2-transformers-converter --model "$OUT/merged" --output_dir "$OUT/ct2-int8" --quantization int8 --force \
  --copy_files tokenizer.json preprocessor_config.json
echo "ready: $OUT/ct2-int8"
