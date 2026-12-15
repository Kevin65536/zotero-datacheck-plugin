# Zotero DataCheck

[![zotero target version](https://img.shields.io/badge/Zotero-7--10.0-green?style=flat-square&logo=zotero&logoColor=CC2936)](https://www.zotero.org)
[![Using Zotero Plugin Template](https://img.shields.io/badge/Using-Zotero%20Plugin%20Template-blue?style=flat-square&logo=github)](https://github.com/windingwind/zotero-plugin-template)

Zotero DataCheck 是一个运行在 Zotero 内部的表格数值筛查插件。它的目标是标记论文表格中值得进一步人工复核的异常模式，帮助读者更快完成初步检查。

## 项目信息

- 支持的 Zotero 版本：Zotero 7 至 10.0.x
- 发布形态：单个 xpi 安装包，可直接在 Zotero 中安装使用
- 构建基础：本项目基于 [Zotero Plugin Template](https://github.com/windingwind/zotero-plugin-template) 搭建

## 适用场景

- 在 Zotero 阅读论文时，快速筛查表格中的可疑数值模式
- 为审稿、复核、文献阅读和方法学习提供一个低门槛的辅助工具
- 在不离开 Zotero 的前提下，对选中的表格文本生成一份检查报告

## PDF 表格复核

整篇扫描和框选使用阅读器右侧的 DataCheck 面板。插件在本机分析 PDF 文本及页面上的表格线，无需 API 密钥。概览页按优先核对、统计提示和重复组合列出风险项，并显示未启用的检测项。点击页码和单元格地址可回到原文校对。

### 安装与打开

1. 下载[最新正式版 XPI](https://github.com/Kevin65536/zotero-datacheck-plugin/releases/latest/download/zotero-data-check.xpi)，或运行 `npm ci` 和 `npm run build`，取出 `.scaffold/build/` 中的 XPI。
2. 在 Zotero 的「工具 → 插件」中点击齿轮，从文件安装。
3. 打开 PDF，使用「工具 → Zotero DataCheck」或页面右键菜单。新打开的 PDF 也可以用工具栏的图表按钮打开侧栏。文本选区弹窗保留快速报告。

### 校对一张表

1. 选择全文扫描、当前页或拖动框选。框选时包含表头和数据行，排除表题和脚注。扫描期间可以取消。
2. 在概览中选择候选表格，核对原文高亮和表头。结构标签只根据对齐、横线与数值密度给出提示，不代表正确率。
3. 直接编辑单元格，或选中单元格后合并右列、按空格拆列、删除行。可撤销当前表最近 20 步操作。结构修正后，定位框可能仍覆盖原始单元格范围。
4. 在图表中切换指标。点和横线显示主值及原表的 ± 范围或区间，不能推断 ± 表示标准差还是标准误。热图按列分别缩放，灰色表示没有可解析的数值。点击图形回到单元格。
5. 在统计复核中检查跨表差异。只有计数百分比共享同一分母时才填写样本量。重复的数值组合可能来自同一基线，同名行列也可能对应不同实验条件。请查原文再判断。
6. 用 CSV、XLSX 或 Markdown 导出当前表。点击保存后，当前附件的复核记录存放在 Zotero 配置目录的 `datacheck-reviews` 下，可通过「打开记录」恢复。关闭文献前请保存。写入笔记需要单独确认，新笔记将遵循 Zotero 自身的同步设置。

### 已知边界

- 实测环境为 Windows 上的 Zotero 10.0.10。较早版本和其他系统未做相同规模的实测。
- 需要 PDF 文本层。不含 OCR，不处理仅由图像构成的表格。孤立无表题表格可以框选。
- 跨页续表、复杂多层表头、并排表、空白合并行与嵌入字体可能导致漏检或错列。置信提示不能替代人工校对。
- 仅在指标方向明确且只有一个数值加粗时检查最优值。跨表匹配依赖首列名称和列标题，不自动推断实验语义。
- 本福特筛查排除复合值、百分比、已识别的有界指标及跨度过窄的样本。阈值用于筛查，不能据此认定研究存在问题。

## 当前支持的检测项

- 重复行
- 重复数值序列
- 主导重复值
- 越界百分比
- 越界 p 值
- 本福特偏离提示
  - 首位/次位/末位
- 舍入堆积
- p值阈值聚集
- 低离散数值列

## 结果如何解读

- DataCheck 输出的是风险信号，不是对论文或作者的结论性判断。
- 报告中的命中项只表示“值得继续检查”，不等于数据一定存在问题。
- 如果报告里同时出现重建诊断，优先先确认选区和表格重建是否准确。
- 对样本量要求较高的检测项，插件会在不适用时明确提示原因。

## 反馈与文档

- 如果你遇到误报、漏报、无法重建表格或界面问题，欢迎提交 issue。
