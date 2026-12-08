---
id: dvorak
name: 机构德沃夏克与客观定强
categoryId: bulletins
order: 2
summary: 各业务机构人工德沃夏克（Dvorak）分析报文（PGTW / KNES / RJTD / RCTP）及 CIMSS 客观定强汇总。
sections:
  - id: pgtw
    name: PGTW（JTWC 德法）
    description: JTWC 发布的热带气旋卫星定位与德法分析，报文头为 `TPPN1x`。
    emptyImageTodo: 待补充 PGTW 德法报文示例
  - id: knes
    name: KNES（NOAA SSD 德法）
    description: NOAA SSD 发布的卫星分析报文，报文头为 `TXPQ2x`。注意自 2026 年 9 月起 SSD 已不再发布西太分析报文。
    emptyImageTodo: 待补充 KNES 德法报文示例
  - id: rjtd
    name: RJTD（JMA 德法）
    description: 日本气象厅发布的卫星分析，原始报文头为 `IUCC10`（BUFR 编码），可在 WIS 原始归档或 weather-models.info 转换表格中查阅。
    emptyImageTodo: 待补充 RJTD / JMA 德法表格示例
  - id: rctp
    name: RCTP（CWA 德法）
    description: 台湾气象署（CWA）德沃夏克分析，目前公开检索来源尚待补充。
    emptyImageTodo: 待补充 RCTP 德法来源与示例
  - id: objective
    name: 客观德法（CIMSS）
    description: CIMSS 基于红外云顶亮温自动计算的客观德法（ADT / AiDT 等），见于 Active Storm Product Summary Pages。
    emptyImageTodo: 待补充 CIMSS 客观德法页面示例
---

**德沃夏克（Dvorak）分析**通过静止红外/可见光云图特征估算热带气旋的中心位置、T 指数（T-number）与当前强度指数（CI）。对照不同机构的人工定强（PGTW、KNES、RJTD、RCTP）与 CIMSS 客观定强，有助于交叉检验 JTWC `AGENCY DVORAK AND AUTOMATED FIXES` 一节的定强结论。
