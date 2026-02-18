import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Package, Plus, Search } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const sampleProducts = [
  { id: 1, name: "Tomatoes", category: "Vegetables", weight: "50 kg", unit: "kg", price: "$2.50/kg", status: "In Stock" },
  { id: 2, name: "Olive Oil", category: "Oils", weight: "10 L", unit: "L", price: "$8.00/L", status: "Low Stock" },
  { id: 3, name: "Chicken Breast", category: "Meat", weight: "30 kg", unit: "kg", price: "$6.50/kg", status: "In Stock" },
  { id: 4, name: "Flour", category: "Dry Goods", weight: "100 lb", unit: "lb", price: "$1.20/lb", status: "In Stock" },
  { id: 5, name: "Mozzarella", category: "Dairy", weight: "15 kg", unit: "kg", price: "$12.00/kg", status: "Low Stock" },
  { id: 6, name: "Basil", category: "Herbs", weight: "500 g", unit: "g", price: "$0.05/g", status: "In Stock" },
  { id: 7, name: "Salmon Fillet", category: "Seafood", weight: "20 lb", unit: "lb", price: "$14.00/lb", status: "Out of Stock" },
];

const Products = () => {
  const [search, setSearch] = useState("");
  const filtered = sampleProducts.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  const statusColor = (s: string) => {
    if (s === "In Stock") return "bg-success/10 text-success border-success/20";
    if (s === "Low Stock") return "bg-warning/10 text-warning border-warning/20";
    return "bg-destructive/10 text-destructive border-destructive/20";
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Products</h1>
          <p className="text-muted-foreground mt-1">Manage products in any weight format</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Add Product</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Unit Price</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((product) => (
              <TableRow key={product.id} className="cursor-pointer hover:bg-muted/50">
                <TableCell className="font-medium">{product.name}</TableCell>
                <TableCell className="text-muted-foreground">{product.category}</TableCell>
                <TableCell>{product.weight}</TableCell>
                <TableCell>{product.price}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={statusColor(product.status)}>
                    {product.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default Products;
