---
title: git clone 後兩個 repo 為何是對等的（equal footing）
type: topic-note
source: Gemini
tags: [gemini, git, 分散式]
sources:
  - https://gemini.google.com/app/dd4c0718a85f3779
updated: 2026-11-22
---
# git clone 後兩個 repo 為何是對等的（equal footing）

本篇重點 a–c，共 3 個。

## 重點整理

(a) <mark style="background: #FFF3A3A6;">equal footing</mark>：Bob 從 Alice clone 出來的 myrepo，擁有與 Alice 原 repo 相同的地位、功能與完整專案歷史。Git 是分散式系統，沒有技術上握有特權的「master／server」副本。

(b) 完整歷史：clone 取得的是全部 commit、branch、log，不只最新檔案。

(c) 自主且雙向：Bob 可離線 commit、建 branch、查歷史，不需 Alice 許可；Alice 也能直接從 Bob 的 repo pull。clone 出來的是獨立完整 repo，而非從屬的 client 副本。（「origin」只是慣例名稱的 remote，不代表特權，見 [[Git/git-origin-remote-and-pull]]）

## 各對話來源

### Git Equal Footing（2026-11-22）— https://gemini.google.com/app/dd4c0718a85f3779

使用者：what do you mean equal footing
Gemini：意指 Bob 的 clone 與 Alice 原 repo 狀態、能力、完整歷史相同；Git 無特權 server 副本；Bob 可離線提交、建分支；雙方可互相 pull；clone 是完整獨立 repo。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| clone 與分散式 | [Pro Git: Distributed Git](https://git-scm.com/book/en/v2/Distributed-Git-Distributed-Workflows) | 對話 2026-11-22，未重新查證 |
