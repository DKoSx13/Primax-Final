# Relaciones principales
```mermaid
erDiagram
 User ||--|| Membership : owns
 Membership ||--o{ Vehicle : registers
 Membership ||--o{ Transaction : purchases
 Transaction ||--|| Payment : charges
 Transaction ||--o| MembershipDebt : owes
 Transaction ||--o{ OnlineOrder : pays
 Station ||--o{ FuelInventory : stocks
 Fuel ||--o{ FuelInventory : contains
 FuelAuthorization ||--o| Transaction : settles
```
[Esquema Prisma completo](../Backend/prisma/schema.prisma).
