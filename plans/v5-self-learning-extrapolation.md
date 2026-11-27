# Plan: Dynamic Pattern Extrapolation & Contextual Constraint Filters (v5)

## Summary
Nâng cấp trí thông minh của Krillocity Tool với 3 trụ cột chính:
1. **Dynamic Pattern Extrapolation (Tự học chuỗi số học / Series)**:
   - Khi bất kỳ từ nào có chứa cấu trúc số/series (ví dụ: `m1 gun`, `mig 21`, `apollo 11`, `saw 2`, `a4 paper`, `f16`, `henry viii`, `pope john xxiii`) được server chấm `accepted: true` (hoặc do đối thủ nộp trúng trong `/results`), hệ thống tự động bóc tách prefix/number/suffix và sinh ra cả chuỗi lân cận (`1..20`, `1..35`, số La Mã `i..xvi`) để nộp ngay trong trận và ghi nhớ vĩnh viễn vào learned bank!
2. **Contextual & Seasonal Modifier Filters (Bộ lọc ngữ cảnh & mùa)**:
   - Nhận diện các từ hạn định ngữ cảnh trong prompt: `winter` vs `summer`, `hot` vs `cold`, `fast` vs `slow`, `indoor` vs `outdoor`, `sweet` vs `sour/spicy`.
   - Ngăn chặn các trường hợp "áo dài" hay "bikini" bị submit vào "winter clothes", phân tách rõ `winter clothing` (parka, coat, scarf, beanie, mittens, puffer jacket, thermal underwear) và `summer clothing` (ao dai, bikini, shorts, tank top, sandals).
3. **Mở rộng Pattern Generators & Seed Bank**:
   - Thêm phim & game franchise số (`saw 1..10`, `fast and furious 1..10`, `rocky 1..6`, `final fantasy 1..16`, `gta 1..5`, v.v.).
   - Thêm đồng vị hóa học (`uranium 235`, `carbon 14`, `helium 3`, `iodine 131`, v.v.).
   - Thêm xe tăng / thiết giáp (`t 34`, `t 54`, `t 72`, `t 90`, `panzer 1..8`, `tiger 1..2`, `leopard 1..2`, `m1 abrams`).
4. **Hỗ trợ Private Rooms**:
   - Xác nhận cơ chế network hook: Private rooms và Public rooms dùng 100% cùng API endpoints `/lineup`, `/answer`, `/results`, hoàn toàn tự học được bình thường.

## Touchpoints
- `src/shared/constraint-filter.js`: Thêm `parseContextualModifiers` & `matchesContextualModifiers`.
- `src/content/trick-generators.js`: Thêm hàm `extrapolatePattern(word)` và các pattern mới (movies, games, isotopes, tanks).
- `src/content/auto-runner.js`: Trigger `extrapolatePattern` khi `accepted === true`, push thẳng các biến thể vào queue.
- `src/content/prompt-harvester.js`: Trigger `extrapolatePattern` cho các đáp án của đối thủ trong `/results` trước khi lưu vào ngân hàng.
- `src/data/seed-bank.json`: Bổ sung danh mục `winter-clothing`, `summer-clothing` và enrich seed answers.
- `tests/engine.test.mjs`: Thêm unit tests cho extrapolation, context filters, và regression test.
