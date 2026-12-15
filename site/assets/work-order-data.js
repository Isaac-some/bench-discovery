// Public test fixture and verified output. No runtime identifiers.
export const order = {
  "prompt": "把带文字层的 PDF 文档转成 Markdown，供标注人员整理训练语料。请保留标注工单的表格结构。验收时核对表头、分隔行、三行素材编号、帧数和金额，以及总帧数和总金额。全部一致才通过，空白输出算失败。请用同一工单的扫描版做对照，单独说明适用范围。",
  "criteria": [
    "请保留标注工单的表格结构",
    "验收时核对表头、分隔行、三行素材编号、帧数和金额，以及总帧数和总金额",
    "全部一致才通过，空白输出算失败",
    "请用同一工单的扫描版做对照，单独说明适用范围"
  ],
  "candidates": [
    "mineru",
    "PyMuPDF4LLM",
    "PaddleOCR-VL-1.8",
    "Ki-OCR",
    "Sangfor-OCR",
    "Youtu-Parsing-Omni",
    "OXR-1.0",
    "TeleOCR",
    "OvisOCR3",
    "MiniCPM-OCR 1.0"
  ],
  "duration": 1630,
  "samples": [
    {
      "id": "records",
      "name": "标注工单 · 文字版",
      "passed": true,
      "output": "**Annotation sheet 2514**\n\n|Clip|Frames|Amount|\n|---|---|---|\n|MANGO|120|48.75|\n|RIVER|350|92.50|\n|NORTH|240|67.25|\n\n\n\nTotal amount = 208.50\n\n\nQuality check: 710 frames\n\n\n",
      "checks": [
        {
          "name": "表头",
          "expected": "Clip · Frames · Amount",
          "actual": "Clip · Frames · Amount",
          "passed": true
        },
        {
          "name": "三列 Markdown 分隔行",
          "expected": "符合",
          "actual": "符合",
          "passed": true
        },
        {
          "name": "表格行数（含表头和分隔行）",
          "expected": "5",
          "actual": "5",
          "passed": true
        },
        {
          "name": "第 1 行",
          "expected": "MANGO · 120 · 48.75",
          "actual": "MANGO · 120 · 48.75",
          "passed": true
        },
        {
          "name": "第 2 行",
          "expected": "RIVER · 350 · 92.50",
          "actual": "RIVER · 350 · 92.50",
          "passed": true
        },
        {
          "name": "第 3 行",
          "expected": "NORTH · 240 · 67.25",
          "actual": "NORTH · 240 · 67.25",
          "passed": true
        },
        {
          "name": "金额合计",
          "expected": "208.50",
          "actual": "208.50",
          "passed": true
        },
        {
          "name": "总帧数",
          "expected": "710",
          "actual": "710",
          "passed": true
        }
      ],
      "inputHash": "86ce29a140e96091d11161b38c9a9f3c5ea0af0bf4a1ec57305e70bf49cee5f3",
      "outputHash": "7eaecd738cab855def28195fbe0d3a18f0ea95d43eb89a058233440db495e43d"
    },
    {
      "id": "scanned",
      "name": "同一工单 · 扫描版",
      "passed": false,
      "output": "",
      "checks": [
        {
          "name": "表头",
          "expected": "Clip · Frames · Amount",
          "actual": "未找到",
          "passed": false
        },
        {
          "name": "三列 Markdown 分隔行",
          "expected": "符合",
          "actual": "不符合",
          "passed": false
        },
        {
          "name": "表格行数（含表头和分隔行）",
          "expected": "5",
          "actual": "0",
          "passed": false
        },
        {
          "name": "第 1 行",
          "expected": "MANGO · 120 · 48.75",
          "actual": "未找到",
          "passed": false
        },
        {
          "name": "第 2 行",
          "expected": "RIVER · 350 · 92.50",
          "actual": "未找到",
          "passed": false
        },
        {
          "name": "第 3 行",
          "expected": "NORTH · 240 · 67.25",
          "actual": "未找到",
          "passed": false
        },
        {
          "name": "金额合计",
          "expected": "208.50",
          "actual": "未找到",
          "passed": false
        },
        {
          "name": "总帧数",
          "expected": "710",
          "actual": "未找到",
          "passed": false
        }
      ],
      "inputHash": "1e99443957fdca2b86eb74eeffc547377e8ef7ab11202004aa0d7050aabb4ec4",
      "outputHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    }
  ]
};
