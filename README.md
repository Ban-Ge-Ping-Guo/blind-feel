# Blind Feel

After downloading and extracting the repository, open the [new workspace](studio/index.html) in your browser. Try setting B in practice mode, then start a blind trial. The [original interface](index.html) and [architecture diagram](studio/architecture.html) also open locally.

A local, single-person blind comparison of two control smoothing settings. Compare pointing performance and perceived smoothness separately, then inspect the input and display traces. Useful for HMI prototypes, knob tuning and interaction design workshops.

![blind-feel in the browser](docs/preview.jpg)

## Run a session

Open `index.html` directly. Practice dragging the dial horizontally or moving the slider. Arrow keys move one unit, Shift + arrow moves five. Pick two different time constants from 0 to 300 ms. Zero follows the input immediately. A larger value smooths more.

1. Select 6, 10, 12 or 20 rounds. Short sessions have fewer control pairs. The labeled synthetic report is available without starting a test.
2. Start the highlighted version. The clock starts at the first movement away from 50. Enter the green target band (±4), hold it for 200 ms, then repeat at the second target. The second version gets the same targets in the same order.
3. Vote for ease of use and visual smoothness separately. Ties are allowed. The current implementation hides parameter labels in the normal interface until all rounds finish. It does not prevent inspection of source code or inference by feel.
4. Compare the revealed settings and inspect individual traces. Export the two-row-per-round CSV and detailed JSON before leaving. Starting a new session discards the previous in-memory report. No data is transmitted or written to browser storage.

## Experimental design

- `protocol.js` creates a seeded schedule. For differing settings, each combination of A/B on the left and left/right first occurs equally often. Same-setting trials include both A/A and B/B. They are reported separately and excluded from version performance and preference counts.
- `Trial` integrates a piecewise-constant command using y(t+Δ) = x + (y(t) − x) exp(−Δ/τ). Each input event advances the old command before replacing it. Hits and holds are measured on displayed frames. Crossing beyond the target's far edge counts as one overshoot until the signal returns. A display gap above 50 ms breaks the continuous hold. The 25 s timeout, a retry, or hiding the page during active interaction resets both versions of that round.
- `app.js` coordinates input, timing via the browser's monotonic clock, staged disclosure and downloads. `dial.js` maps the full 0–100 range onto 266°. `report.js` draws the raw input as a staircase and the sampled output as a polyline. The passive example is generated with the same trial state machine and fictional votes.

## Data and verification

The JSON contains the seed, settings, protocol limits, discarded round count and each completed round's left/right labels, presentation order, targets, votes and trials. Input tuples are [milliseconds, command]. Live and synthetic JSON share schema version 2. The ordered names are in `frameFields`. Each frame contains [milliseconds, output, command, evaluatedTarget, nextDisplayTarget]. The first four fields keep their original positions. When a hold completes, the target used to judge the frame can differ from the band presented next. The fifth field is null when there is no further active target in that trial. For version 1 data, field four was the evaluated target and there was no fifth field. CSV columns are unchanged. Both clocks restart on the first input for each version. A trial's total time includes both holds. First-entry time is relative to each target's activation. Browser intervals are not device latency measurements.

Run `node --test` on Node.js 20+. Tests cover joint counterbalancing, controls, exponential updates, frame gaps, overshoots and exports. For a manual check, always choose the left version during six rounds. The four comparison rounds give each variant two votes. Both control rounds reveal a left preference. Try the synthetic report before running a live session.

Results describe one participant on one setup. A known slider position, display refresh, learning, repeated targets, retries and the chosen input device can influence the result. Avoid generalizing small differences. Future work could add external encoder input, task-specific filters and paired analysis across sessions.

## 中文指南

双击 `index.html`。先练习横拖表盘、滑杆或方向键，按住 Shift 可每次改变 5 个单位。设定两种不同的时间常数，0 ms 代表直接跟随，数值越大越平滑。可以先看「合成报告」，其中的选择和轨迹专供演示。

开始后按高亮次序体验左右两版。首次离开 50 时开始计时，每次进入绿色目标 ±4 后保持 200 ms，再找第二个目标。两版目标相同。每轮分别评价操作手感和视觉流畅程度，可选无差别。完成前不显示版本映射。重做、活动期间切出页面或单版超过 25 秒会重置整轮。

`protocol.js` 配平不同参数在左右和先后位置的次数，另外插入同参数对照，按实际事件时间更新一阶滤波。`dial.js` 画表盘，`app.js` 管理会话，`report.js` 显示输入与响应。对照不参与版本胜负。超过 50 ms 的显示帧间隔会打断连续停稳。浏览器计时不能替代设备延迟测量。

结束后在切换页面或开始新实验前导出 CSV 和完整 JSON。输入为毫秒时间与指令。合成示例与实际会话共用第 2 版 JSON，包含 version、limits 和 frameFields。帧记录依次为毫秒时间、输出、指令、本帧判定目标、接下来显示的活动目标。刚满足停稳时间时，后两个值可能不同。该版任务结束时第五项为 null。第 1 版的前四项顺序保留，CSV 列不变。数据不上传。用 Node.js 20+ 执行 `node --test`。手测可在六轮中始终选左，四个异参轮应各得 2 票，同参两轮都显示选左。后续可接入外部编码器、增加不同滤波器并做跨日配对复测。
