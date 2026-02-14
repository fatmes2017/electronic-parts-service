# مستندات کامل API

## GraphQL API

### Queries

#### `part(id: ID!): Part`
دریافت اطلاعات یک قطعه با شناسه

**Example:**
```graphql
query {
  part(id: "part_123") {
    id
    partNumber
    manufacturer
    description
    price
    inStock
    category {
      name
    }
    supplier {
      name
      email
    }
  }
}
searchParts(query: String!, filter: PartFilterInput): PartSearchResult
جستجوی پیشرفته قطعات

Parameters:

query: عبارت جستجو

filter: فیلترهای پیشرفته

categoryId: شناسه دسته‌بندی

manufacturer: نام سازنده

minPrice: حداقل قیمت

maxPrice: حداکثر قیمت

inStock: فقط موجودی‌ها

Mutations
createPart(input: PartCreateInput!): PartMutationResponse
ایجاد قطعه جدید

updateInventory(id: ID!, quantity: Int!, reason: String!): PartMutationResponse
به‌روزرسانی موجودی

Subscriptions
partCreated: Part!
دریافت لحظه‌ای قطعات جدید

inventoryChanged: InventoryChange!
دریافت تغییرات موجودی

REST API
GET /health
بررسی سلامت سرویس

GET /metrics
متریک‌های Prometheus

GET /ready
بررسی آماده‌باش (برای Kubernetes)

POST /api/webhooks/register
ثبت Webhook جدید