---
id: sar
name: SAR 合成孔径雷达风场
categoryId: polar
order: 2
summary: 基于 C 波段交叉极化合成孔径雷达反演高分辨率海面风场，在高风速条件下不易饱和，适合强台风内核结构与极值风速评估。
---

**SAR（Synthetic Aperture Radar，合成孔径雷达）** 利用星载雷达（如 Sentinel-1、RADARSAT Constellation Mission 等）对海面进行高分辨率扫描并反演海面 10 米风速。

- **核心优势**：相比传统散射计，交叉极化 SAR 在高风速段具备更强的抗饱和能力，能够以数百米至公里级分辨率刻画台风眼墙风速梯度、眼区大小及内核峰值风速（RMW）。
- **使用注意**：RCM 和 S1C 系列卫星的扫描强度同一时间内可能不统一，两者中 RCM 偏高而 S1C 偏低。
