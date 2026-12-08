---
id: ascat
name: ASCAT 散射计风场
categoryId: polar
order: 1
summary: 利用星载微波散射计扫描海面粗糙度反演海面风矢量，适用于热带扰动、热带低压升格与外围风圈评估。
sections:
  - id: standard
    name: 常规风场（12.5 km / 25 km）
    description: 标准分辨率海面风羽与风速分布，适合识别低压环流中心、闭合风圈及 34/50 kt 风圈半径。
  - id: uhr
    name: 超高分辨率（UHR）
    description: Ultra-High Resolution（UHR）高分辨率反演产品，在小尺度内核与较高风速区间的分辨能力优于常规产品。
---

**ASCAT（Advanced Scatterometer）** 搭载于 MetOp 系列极轨卫星，通过向海面发射 C 波段微波脉冲并测量后向散射信号（海浪粗糙度）反推 10 米海面风速与风向。

- **适用场景**：在热带低压升格、热带风暴升级台风以及初始风圈半径（Wind Radii）划定时具有很高的参考价值，也可在高层云系遮蔽下辅助判断低层环流中心位置。
- **使用局限**：受雨衰及海面散射信号饱和效应影响，常规 ASCAT 对台风及以上强度的极值风速往往偏低或不可靠；此时可结合 **UHR** 产品观察内核心细节，但强台风定强仍需配合 SAR 或微波资料综合判断。
