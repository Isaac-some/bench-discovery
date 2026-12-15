// Only the public task, resource names, evidence and historical ranks are retained.
import { order } from './work-order-data.js';

const candidates = [
  {
    "name": "mineru",
    "type": "工具",
    "kind": "tool",
    "summary": "把带文字层的 PDF 转成 Markdown，适合从表格和技术手册中提取训练语料。",
    "uri": "tool:mineru",
    "version": "4.4.6",
    "evidence": [
      {
        "kind": "lead",
        "source": "https://pypi.org/project/mineru/",
        "summary": "把带文字层的 PDF 转成 Markdown，适合从表格和技术手册中提取训练语料。"
      }
    ]
  },
  {
    "name": "PyMuPDF4LLM",
    "type": "工具",
    "kind": "tool",
    "summary": "将 PDF 文档内容提取为 Markdown、JSON、TXT，用于整理结构化语料。",
    "uri": "tool:PyMuPDF4LLM",
    "version": "2.2",
    "evidence": [
      {
        "kind": "lead",
        "source": "https://pymupdf.readthedocs.io/en/latest/pymupdf4llm/index.html",
        "summary": "将 PDF 文档内容提取为 Markdown、JSON、TXT，用于整理结构化语料。"
      }
    ],
    "wikiId": "pymupdf4llm"
  },
  {
    "name": "convert-pdf-to-md",
    "type": "Skill",
    "kind": "skill",
    "summary": "把 PDF 转成含正文与表格的 Markdown，并另存可提取的嵌入图片，供语料检索、摘要或字段整理。",
    "uri": "tool:convert-pdf-to-md"
  },
  {
    "name": "legal-ocr",
    "type": "Skill",
    "kind": "skill",
    "summary": "将 PDF、图片、Office 文档或网址转成可编辑 Markdown，供文书归档、OCR复核和后续文本处理。",
    "uri": "tool:legal-ocr"
  },
  {
    "name": "byted-las-pdf-parse-doubao",
    "type": "Skill",
    "kind": "skill",
    "summary": "将 PDF 或扫描件解析为结构化 Markdown、文本和表格，可用于整理文档语料或提取数据生产所需内容。",
    "uri": "tool:byted-las-pdf-parse-doubao"
  },
  {
    "name": "docs-pdf",
    "type": "Skill",
    "kind": "skill",
    "summary": "把 PDF 中的文字、表格和版式信息提取为 Markdown、文本及结构化文件，供资料整理与训练数据加工。",
    "uri": "tool:docs-pdf"
  },
  {
    "name": "unlimited-ocr-batch-folder",
    "type": "Skill",
    "kind": "skill",
    "summary": "批量把文件夹中的 PDF 和图片转成 Markdown，供文档语料整理、公式与表格提取，并记录逐文件处理状态。",
    "uri": "tool:unlimited-ocr-batch-folder"
  },
  {
    "name": "unlimited-ocr-parse-document",
    "type": "Skill",
    "kind": "skill",
    "summary": "将单张图片、PDF 或目录中的文档解析为 Markdown，提取文字、LaTeX 公式、表格和版面框，供文档语料加工。",
    "uri": "tool:unlimited-ocr-parse-document"
  }
];
export const report = {
  "title": "需求示例.txt",
  "createdAt": "2026-12-15T04:33:21.146Z",
  "requirements": [
    {
      "id": "content-reorganization",
      "name": "内容重组",
      "group": "摘要与重组",
      "sources": [
        {
          "fileName": "需求示例.txt",
          "quote": "把带文字层的 PDF 文档转成 Markdown"
        }
      ],
      "priority": null,
      "inferred": true,
      "candidateCount": 8,
      "candidateNames": [
        "mineru",
        "PyMuPDF4LLM"
      ],
      "leads": 0,
      "evidence": "public"
    },
    {
      "id": "document-text-extraction",
      "name": "文档文本提取",
      "group": "文字与语音识别",
      "sources": [
        {
          "fileName": "需求示例.txt",
          "quote": "把带文字层的 PDF 文档转成 Markdown"
        }
      ],
      "priority": null,
      "inferred": true,
      "candidateCount": 8,
      "candidateNames": [
        "mineru",
        "PyMuPDF4LLM"
      ],
      "leads": 0,
      "evidence": "public"
    }
  ],
  "context": [
    {
      "fileName": "需求示例.txt",
      "quote": "供标注人员整理训练语料",
      "start": 25,
      "end": 36,
      "materialIndex": 0,
      "role": "background"
    },
    {
      "fileName": "需求示例.txt",
      "quote": "请保留标注工单的表格结构",
      "start": 37,
      "end": 49,
      "materialIndex": 0,
      "role": "constraint",
      "acceptance": "format"
    },
    {
      "fileName": "需求示例.txt",
      "quote": "验收时核对表头、分隔行、三行素材编号、帧数和金额，以及总帧数和总金额",
      "start": 50,
      "end": 84,
      "materialIndex": 0,
      "role": "constraint",
      "acceptance": "check"
    },
    {
      "fileName": "需求示例.txt",
      "quote": "全部一致才通过，空白输出算失败",
      "start": 85,
      "end": 100,
      "materialIndex": 0,
      "role": "constraint",
      "acceptance": "verdict"
    },
    {
      "fileName": "需求示例.txt",
      "quote": "请用同一工单的扫描版做对照，单独说明适用范围",
      "start": 101,
      "end": 123,
      "materialIndex": 0,
      "role": "constraint",
      "acceptance": "control"
    }
  ],
  "mode": "可单独执行的工具与公开证据 · 本地证据排序",
  "demandChart": {
    "mode": "priority",
    "axes": [
      {
        "id": "retrieval",
        "name": "检索与采集",
        "value": null,
        "abilities": []
      },
      {
        "id": "perception",
        "name": "识别与提取",
        "value": null,
        "abilities": [
          "文档文本提取"
        ]
      },
      {
        "id": "alignment",
        "name": "定位、跟踪与对齐",
        "value": null,
        "abilities": []
      },
      {
        "id": "reasoning",
        "name": "推理、计算与决策",
        "value": null,
        "abilities": []
      },
      {
        "id": "creation",
        "name": "设计、生成与编辑",
        "value": null,
        "abilities": [
          "内容重组"
        ]
      },
      {
        "id": "planning",
        "name": "规划、交互与协作",
        "value": null,
        "abilities": []
      },
      {
        "id": "instruction",
        "name": "执行与交付",
        "value": null,
        "abilities": []
      },
      {
        "id": "verification",
        "name": "核验与评价",
        "value": null,
        "abilities": []
      }
    ]
  },
  "gaps": [
    "需求示例.txt 中的验收条件待实测核对：“请保留标注工单的表格结构”",
    "需求示例.txt 中的验收条件待实测核对：“验收时核对表头、分隔行、三行素材编号、帧数和金额，以及总帧数和总金额”",
    "需求示例.txt 中的验收条件待实测核对：“全部一致才通过，空白输出算失败”",
    "需求示例.txt 中的验收条件待实测核对：“请用同一工单的扫描版做对照，单独说明适用范围”"
  ],
  "solutionRanking": {
    "before": [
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
    "after": [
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
    "method": "本地证据排序",
    "channels": [
      "可单独执行的工具",
      "本地语义向量",
      "关键词精确匹配",
      "相关公开榜单"
    ],
    "limitations": [
      "缺同任务的组合成绩，模型和框架分开列出。",
      "独立工具依据转换方向和交付格式入选。模型候选另作备选，不能沿用工具实测。"
    ]
  },
  "indexedCount": 6260,
  "candidateCount": 20,
  "ranking": {
    "corpus": 5893,
    "recalled": 45,
    "reranked": 45,
    "graded": 45,
    "vectorFailed": false,
    "rerankFailed": false,
    "modelsEnabled": true
  },
  "retrieval": {
    "total": 546,
    "hits": [
      {
        "name": "PyMuPDF4LLM",
        "id": "pymupdf4llm",
        "kind": "tool",
        "summary": "将 PDF 文档内容提取为 Markdown、JSON 或 TXT。",
        "version": "2.2"
      }
    ]
  },
  "extraction": {
    "status": "rules"
  },
  "steps": [
    {
      "name": "内容重组",
      "quote": "把带文字层的 PDF 文档转成 Markdown",
      "fileName": "需求示例.txt",
      "inferred": true,
      "total": 45,
      "recalled": 45,
      "reranked": 45,
      "recall": {
        "profile": 100,
        "vector": 50,
        "profileEligible": 100,
        "vectorEligible": 50,
        "overlap": 44,
        "limit": 100,
        "vectorState": "complete",
        "withheld": 0,
        "graded": 45,
        "vectorOnly": 0
      }
    },
    {
      "name": "文档文本提取",
      "quote": "把带文字层的 PDF 文档转成 Markdown",
      "fileName": "需求示例.txt",
      "inferred": true,
      "total": 45,
      "recalled": 45,
      "reranked": 45,
      "recall": {
        "profile": 100,
        "vector": 50,
        "profileEligible": 100,
        "vectorEligible": 50,
        "overlap": 44,
        "limit": 100,
        "vectorState": "complete",
        "withheld": 0,
        "graded": 45,
        "vectorOnly": 0
      }
    }
  ],
  "harnessCandidates": [
    {
      "name": "Antigravity SDK",
      "reason": "在 Python 程序中运行 Agent，配置工作区和可用工具，读取多轮会话与执行事件。",
      "uri": "harness:Antigravity SDK",
      "evaluationStatus": "框架资料 · 配对待测",
      "harness": "Antigravity SDK"
    },
    {
      "name": "Claude Code",
      "reason": "支持非交互运行、工具许可清单和结构化输出。",
      "uri": "harness:Claude Code",
      "evaluationStatus": "框架资料 · 配对待测",
      "harness": "Claude Code"
    },
    {
      "name": "Codex CLI",
      "reason": "可用 codex exec 批量运行，读取逐步事件和结构化输出。",
      "uri": "harness:Codex CLI",
      "evaluationStatus": "框架资料 · 配对待测",
      "harness": "Codex CLI"
    },
    {
      "name": "DeepSeek Harness（DSH）",
      "reason": "通过插件组合工具和运行行为。同一版本可产生多种有效配置。",
      "uri": "harness:DeepSeek Harness（DSH）",
      "evaluationStatus": "框架资料 · 配对待测",
      "harness": "DeepSeek Harness（DSH）"
    }
  ],
  "recommendations": [
    {
      "name": "mineru",
      "reason": "把带文字层的 PDF 转成 Markdown，适合从表格和技术手册中提取训练语料。 用本地 Flash 模式解析，按行比对原文的表头、单元格和合计。扫描发票需要另备 OCR。",
      "changeReason": "所需步骤可用同一个工具完成。先用样本核对输入和输出，再决定是否批量处理。",
      "evaluationStatus": "有同来源的单项记录，适用范围见下方",
      "gaps": [
        "本次只核验了文本版。扫描版缺权重，不能据此判断识别准确率。",
        "需确认版本、权限和费用。"
      ],
      "standalone": true,
      "uri": "tool:mineru",
      "version": "4.4.6",
      "tools": [
        {
          "task": "将 PDF 内容整理为 Markdown，先核对文字层、段落顺序与输出格式",
          "trial": "实测版本 4.4.6。Flash 本地模式在英文文本 PDF 上找齐 14/14 个字段，保留 Markdown 表格。扫描版缺少本地模型，未计分。",
          "uri": "tool:mineru"
        }
      ],
      "evidence": [
        {
          "kind": "tool",
          "title": "查看项目原文",
          "url": "https://pypi.org/project/mineru/",
          "summary": "把带文字层的 PDF 转成 Markdown，适合从表格和技术手册中提取训练语料。 用本地 Flash 模式解析，按行比对原文的表头、单元格和合计。扫描发票需要另备 OCR。"
        }
      ]
    },
    {
      "name": "PyMuPDF4LLM",
      "reason": "将 PDF 文档内容提取为 Markdown、JSON、TXT，用于整理结构化语料。 输入 PDF 文件，按后续处理要求选择 Markdown 或 JSON 或 TXT 输出。抽查原文与导出内容是否一致。",
      "changeReason": "所需步骤可用同一个工具完成。先用样本核对输入和输出，再决定是否批量处理。",
      "evaluationStatus": "有同来源的单项记录，适用范围见下方",
      "gaps": [
        "本次只验证文字版与扫描版工单，其他格式、语言与配置仍需复测。",
        "需确认版本、权限和费用。"
      ],
      "standalone": true,
      "uri": "tool:PyMuPDF4LLM",
      "version": "2.2",
      "tools": [
        {
          "task": "将 PDF 内容整理为 Markdown，先核对文字层、段落顺序与输出格式",
          "trial": "工具版本 2.2，未启用 OCR。两份同内容标注工单，文字版通过（8/8），扫描版未提取到内容。仅适用于这套配置和样本。",
          "uri": "tool:PyMuPDF4LLM"
        }
      ],
      "evidence": [
        {
          "kind": "tool",
          "title": "查看项目原文",
          "url": "https://pymupdf.readthedocs.io/en/latest/pymupdf4llm/index.html",
          "summary": "将 PDF 文档内容提取为 Markdown、JSON、TXT，用于整理结构化语料。 输入 PDF 文件，按后续处理要求选择 Markdown 或 JSON 或 TXT 输出。抽查原文与导出内容是否一致。"
        },
        {
          "kind": "tool",
          "title": "查看单测原件和判定",
          "url": "#/tasks/tool-check?run=pdf-table-2514",
          "summary": "工具版本 2.2，未启用 OCR。两份同内容标注工单，文字版通过（8/8），扫描版未提取到内容。仅适用于这套配置和样本。"
        }
      ]
    },
    {
      "name": "PaddleOCR-VL-1.8",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.43 %。框架另列。",
      "beforeRank": 3,
      "afterRank": 3,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "PaddleOCR-VL-1.8",
      "modelVersion": "PaddleOCR-VL-1.8",
      "uri": "model:PaddleOCR-VL-1.8",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.43 %。框架另列。"
        }
      ]
    },
    {
      "name": "Ki-OCR",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.27 %。框架另列。",
      "beforeRank": 4,
      "afterRank": 4,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "Ki-OCR",
      "modelVersion": "Ki-OCR",
      "uri": "model:Ki-OCR",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.27 %。框架另列。"
        }
      ]
    },
    {
      "name": "Sangfor-OCR",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.12 %。框架另列。",
      "beforeRank": 5,
      "afterRank": 5,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "Sangfor-OCR",
      "modelVersion": "Sangfor-OCR",
      "uri": "model:Sangfor-OCR",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.12 %。框架另列。"
        }
      ]
    },
    {
      "name": "Youtu-Parsing-Omni",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.11 %。框架另列。",
      "beforeRank": 6,
      "afterRank": 6,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "Youtu-Parsing-Omni",
      "modelVersion": "Youtu-Parsing-Omni",
      "uri": "model:Youtu-Parsing-Omni",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.11 %。框架另列。"
        }
      ]
    },
    {
      "name": "OXR-1.0",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.03 %。框架另列。",
      "beforeRank": 7,
      "afterRank": 7,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "OXR-1.0",
      "modelVersion": "OXR-1.0",
      "uri": "model:OXR-1.0",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 97.03 %。框架另列。"
        }
      ]
    },
    {
      "name": "TeleOCR",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 96.91 %。框架另列。",
      "beforeRank": 8,
      "afterRank": 8,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "TeleOCR",
      "modelVersion": "TeleOCR",
      "uri": "model:TeleOCR",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 96.91 %。框架另列。"
        }
      ]
    },
    {
      "name": "OvisOCR3",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 96.6861 %。框架另列。",
      "beforeRank": 9,
      "afterRank": 9,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "OvisOCR3",
      "modelVersion": "OvisOCR3",
      "uri": "model:OvisOCR3",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 96.6861 %。框架另列。"
        }
      ]
    },
    {
      "name": "MiniCPM-OCR 1.0",
      "reason": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 96.44 %。框架另列。",
      "beforeRank": 10,
      "afterRank": 10,
      "changeReason": "未改变顺序。",
      "evaluationStatus": "公开榜单 · 本项目待测",
      "gaps": [
        "缺同任务的模型与框架配对成绩"
      ],
      "model": "MiniCPM-OCR 1.0",
      "modelVersion": "MiniCPM-OCR 1.0",
      "uri": "model:MiniCPM-OCR 1.0",
      "evidence": [
        {
          "kind": "board",
          "title": "OmniDocBench",
          "url": "https://github.com/opendatalab/OmniDocBench",
          "summary": "参照 OmniDocBench 的文档解析。金额复算与业务决策需另测。该模型或方案在本组的 Overall 为 96.44 %。框架另列。"
        }
      ]
    }
  ],
  "id": "work-order-report"
};
report.materials = [{fileName:report.title,text:order.prompt}];
for (const step of report.steps) step.candidates=candidates;
