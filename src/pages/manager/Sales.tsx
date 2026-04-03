import { ShoppingCart, TrendingUp, DollarSign } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const todaySales = [
  { id: "S-001", item: "Pasta Carbonara", qty: 8, price: "$15.00", total: "$120.00", time: "12:30 PM" },
  { id: "S-002", item: "Caesar Salad", qty: 5, price: "$11.00", total: "$55.00", time: "12:45 PM" },
  { id: "S-003", item: "Grilled Salmon", qty: 3, price: "$22.00", total: "$66.00", time: "1:00 PM" },
  { id: "S-004", item: "Beef Burger", qty: 6, price: "$14.00", total: "$84.00", time: "1:15 PM" },
  { id: "S-005", item: "Tiramisu", qty: 10, price: "$8.00", total: "$80.00", time: "1:30 PM" },
  { id: "S-006", item: "Tomato Soup", qty: 4, price: "$9.00", total: "$36.00", time: "2:00 PM" },
];

const Sales = () => {
  const totalRevenue = todaySales.reduce((sum, s) => sum + parseFloat(s.total.replace("$", "")), 0);
  const totalItems = todaySales.reduce((sum, s) => sum + s.qty, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Sales</h1>
        <p className="text-muted-foreground mt-1">Track daily sales and revenue</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-success" />
            <span className="text-sm text-muted-foreground">Today's Revenue</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">${totalRevenue.toFixed(2)}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-primary" />
            <span className="text-sm text-muted-foreground">Items Sold</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{totalItems}</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-warning" />
            <span className="text-sm text-muted-foreground">Avg Order</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">
            ${(totalRevenue / todaySales.length).toFixed(2)}
          </p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {todaySales.map((sale) => (
              <TableRow key={sale.id}>
                <TableCell className="text-muted-foreground">{sale.id}</TableCell>
                <TableCell className="font-medium">{sale.item}</TableCell>
                <TableCell>{sale.qty}</TableCell>
                <TableCell className="text-muted-foreground">{sale.price}</TableCell>
                <TableCell className="font-semibold">{sale.total}</TableCell>
                <TableCell className="text-muted-foreground">{sale.time}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default Sales;
