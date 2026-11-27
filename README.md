# Krillocity Red & Gold Auto Tool (Chrome Extension MV3)

Extension hỗ trợ tự động trả lời các tier hiếm (**Rare / Deep Cut / One in a Krillion** - cam/đỏ/vàng) trên `https://playdaily.org/krillocity` và `https://playdaily.org/krillion`.

## Tính năng chính
- **Bắt đề & kết quả real-time** qua `MAIN`-world fetch hook (`page-hook.js`) + DOM observer.
- **Tự học cả phòng (`PromptHarvester`)**: Tự động ghi nhớ mọi câu hỏi từ `/lineup` và thu thập đáp án Đỏ/Vàng của tất cả người chơi khác từ `/results` + `.kb-reveal`.
- **3 tầng tìm đáp án Đỏ/Vàng (không cần API key AI)**:
  1. **Learned & Seed Bank**: Kho tự học mọi đáp án đã trúng theo từng câu hỏi (`krillion > deepcut > rare`) + hơn 68 bộ seed chuyên sâu (đủ món ăn Việt Nam không dấu, airlines, subway cities, collective nouns, winter/summer clothing, military tanks, isotopes, v.v.) có bộ lọc loại trừ ngữ cảnh và mùa (winter/summer/indoor/outdoor).
  2. **Trick Generators & Dynamic Self-Learning Extrapolator**: Tự động nhận diện câu hỏi để xả các mẹo như `pho ga`, `pho bo`, `my cay cap do 1..20`, `m1 gun..m30 gun`, `f1 plane..f35 plane`, `apollo 1..17`, phim/game số (`saw 1..10`, `final fantasy 1..16`, `gta 1..5`), xe tăng `t 34..t 90`, `panzer 1..8`. Đặc biệt: **Tự động suy luận chuỗi (Extrapolation)** — khi một đáp án số/series (`m1 gun`, `saw 2`, `mig 21`) trúng, hệ thống tự động sinh cả chuỗi lân cận và đẩy lên đầu hàng đợi!
  3. **Live Wikipedia & Wikidata Lookup**: Tự động tra cứu thực thể hiếm (bỏ qua top phổ biến) cho câu hỏi mới qua Service Worker.
- **Full Auto Adaptive Pacing & Circuit-Breaker**: Tự điền và gửi đúng chuẩn React input của game (~285ms), tự giãn nhịp nếu gặp `"too fast"` / `429`, tự nhận `suggest`, tự né trùng lặp (`NFD` không dấu), tự cắt nguồn nếu sai liên tiếp 5 câu, và fallback local seed nếu mất kết nối Service Worker.
- **Overlay HUD & Popup Bank Manager**: Bật/tắt nhanh (`Alt+A`), thêm mẹo trực tiếp trong trận, quản lý/tìm kiếm/sửa/lọc theo tier và **Export/Import JSON** trong popup extension.

## Cài đặt (Load Unpacked)
1. Mở Chrome / Edge / Cốc Cốc và truy cập `chrome://extensions`.
2. Bật **Developer mode** (Chế độ dành cho nhà phát triển).
3. Bấm **Load unpacked** (Tải tiện ích đã giải nén) và chọn thư mục project.
4. Vào `https://playdaily.org/krillocity` hoặc `https://playdaily.org/krillion` và đua thôi!

## Chạy kiểm thử
```bash
node --test --test-force-exit tests/engine.test.mjs
```
