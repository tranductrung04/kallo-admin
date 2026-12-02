# Kallo – Admin Panel

> Cổng quản trị web (React / Vite / TypeScript) cho **Kallo** – hệ thống trợ lý chăm sóc sức khỏe và dinh dưỡng tích hợp AI: quản lý người dùng, cơ sở dữ liệu món ăn & nguyên liệu, duyệt món người dùng đóng góp, danh mục hoạt động, bệnh mãn tính, gamification và chiến dịch thông báo đẩy.

![React](https://img.shields.io/badge/React-19.0-149ECA)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.3-06B6D4)
![Node](https://img.shields.io/badge/Node.js-18%2B-339933)

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Tính năng chính](#tính-năng-chính)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Yêu cầu hệ thống](#yêu-cầu-hệ-thống)
- [Cấu hình môi trường](#cấu-hình-môi-trường)
- [Cài đặt & chạy dự án](#cài-đặt--chạy-dự-án)
- [Testing & Kiểm tra mã nguồn](#testing--kiểm-tra-mã-nguồn)
- [License](#license)

## Giới thiệu

**Kallo Admin Panel** là giao diện quản trị tập trung dành cho đội ngũ vận hành hệ thống **Kallo**.

Các thành phần khác của hệ thống:

| Thành phần                 | Công nghệ                     | Repository                                                                 |
| -------------------------- | ----------------------------- | -------------------------------------------------------------------------- |
| **Admin Panel (repo này)** | React 19, Vite, TypeScript    |                                                                            |
| Mobile App                 | React Native, Expo, TypeScript | [kallo-frontend](https://github.com/tranductrung04/kallo-frontend)         |
| Backend                    | Java 21, Spring Boot 4.x      | [kallo-backend](https://github.com/tranductrung04/kallo-backend)           |
| AI Service                 | Python, FastAPI, ONNX Runtime | _(cập nhật link)_                                                          |

## Tính năng chính

- **Tổng quan (Dashboard):** thống kê KPI hệ thống theo mốc thời gian (`7d` / `30d` / `90d`), biểu đồ gamification, thử thách nổi bật và danh sách người dùng mới đăng ký.
- **Quản lý người dùng:** tìm kiếm, lọc theo vai trò/trạng thái, xem chi tiết tài khoản, khóa/mở khóa (`ACTIVE` / `DISABLED`), phân quyền `USER` / `ADMIN`, quản lý và thu hồi phiên đăng nhập.
- **Quản lý món ăn & kiểm duyệt:** danh sách món ăn kèm phân bổ Macro (`P / C / F`), thêm/sửa món ăn, ẩn mềm/khôi phục, nhập hàng loạt từ Excel/CSV (`xlsx`), hàng đợi duyệt món ăn do người dùng đóng góp.
- **Quản lý nguyên liệu:** quản lý dinh dưỡng trên 100g kèm thanh phân bổ Macro (`P / C / F`), gắn nhãn chất gây dị ứng, bật/tắt trạng thái sử dụng.
- **Danh mục hoạt động (MET) & Bệnh mãn tính:** quản lý chỉ số MET (Nhẹ / Vừa / Nặng) kèm bộ ảnh minh họa đồng bộ với mobile, quản lý danh mục bệnh mãn tính và quy tắc thực đơn.
- **Gamification (Huy hiệu & Thử thách):** cấu hình huy hiệu (đồng bộ bộ `icon_key` chuẩn với mobile), tạo và quản lý thử thách cộng đồng theo trạng thái.
- **Chiến dịch thông báo đẩy (Push Notifications):** tạo, lên lịch, hủy lịch và xem trước hiển thị thông báo trên iOS / Android; theo dõi thông báo hệ thống trên thanh header.
- **Tiện ích giao diện:** tìm kiếm nhanh toàn cục, chuyển đổi ngôn ngữ VI / EN, giao diện Light / Dark mode, xuất báo cáo CSV.

## Công nghệ sử dụng

| Thành phần       | Công nghệ                                       |
| ---------------- | ----------------------------------------------- |
| Ngôn ngữ         | TypeScript 7.0                                  |
| Framework & Build | React 19, Vite 8.3                              |
| Styling          | Tailwind CSS 4.3 (`@tailwindcss/vite`)          |
| Điều hướng       | React Router DOM 7                              |
| Biểu tượng       | Lucide React                                    |
| Hiệu ứng         | Motion                                          |
| Xử lý Excel/CSV  | SheetJS (`xlsx`)                                |
| HTTP Client      | Fetch API + Spring Boot Adapter (`springAdapter`) |
| Quản lý gói      | npm                                             |

## Yêu cầu hệ thống

- Node.js 18.0.0 trở lên
- npm (hoặc bun / pnpm)
- Backend `kallo-backend` đang chạy.
## Cấu hình môi trường

Sao chép file `.env.example` thành `.env`.

```bash
cp .env.example .env
```

## Cài đặt & chạy dự án

### 1. Clone repository

```bash
git clone https://github.com/tranductrung04/kallo-admin.git
cd kallo-admin
```

### 2. Cài đặt dependencies

```bash
npm install
```

### 3. Chạy ứng dụng

```bash
npm run dev        # Khởi động Vite Dev Server tại http://localhost:3000
npm run build      # Build bản production vào thư mục dist/
npm run preview    # Xem trước bản production tại http://localhost:3000
npm run clean      # Xóa thư mục dist/
```

## Testing & Kiểm tra mã nguồn

```bash
npm run lint       # Kiểm tra kiểu TypeScript (tsc --noEmit)
```

## License

MIT. See [LICENSE](LICENSE) file.
