# docs/ARCHITECTURE.md
# معماری سرویس قطعات الکترونیکی

## نمای کلی
این سرویس با معماری میکروسرویس و رویدادمحور طراحی شده است.

## تکنولوژی‌های استفاده شده
- **Node.js** + **TypeScript**: زبان برنامه‌نویسی
- **GraphQL**: API لایه
- **PostgreSQL**: دیتابیس اصلی
- **Prisma**: ORM
- **Elasticsearch**: موتور جستجو
- **Kafka**: صف پیام
- **Redis**: کش و session
- **Docker**: کانتینرسازی
- **Kubernetes**: orchestration

## دیاگرام معماری
[Client] → [Load Balancer] → [API Gateway]
↓
[GraphQL Federation]
↓
┌──────────────────┬──────────┴──────────┬──────────────────┐
↓ ↓ ↓ ↓
[Part Service] [Category Service] [Search Service] [Auth Service]
↓ ↓ ↓ ↓
[PostgreSQL] [PostgreSQL] [Elasticsearch] [Redis]
↓ ↓ ↓ ↓
└──────────────────┴──────────┬──────────┴──────────────────┘
↓
[Kafka]
↓
┌──────────────┴──────────────┐
↓ ↓
[Notification Service] [Analytics Service]


## جریان داده
1. درخواست از طریق GraphQL دریافت می‌شود
2. احراز هویت و اعتبارسنجی انجام می‌شود
3. داده در PostgreSQL ذخیره می‌شود
4. رویداد به Kafka ارسال می‌شود
5. مصرف‌کنندگان:
   - Elasticsearch: ایندکس‌گذاری برای جستجو
   - Notification: ارسال اعلان
   - Analytics: به‌روزرسانی آمار

## مقیاس‌پذیری
- Horizontal scaling برای همه سرویس‌ها
- Sharding برای Elasticsearch
- Partitioning برای Kafka
- Read replicas برای PostgreSQL