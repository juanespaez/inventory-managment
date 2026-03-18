import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Package, Loader2, CheckCircle, Archive } from "lucide-react";

const stockData = {
  inStock: [
    { name: "Tomatoes", quantity: "50 kg", value: "$125.00" },
    { name: "Chicken Breast", quantity: "30 kg", value: "$195.00" },
    { name: "Flour", quantity: "100 lb", value: "$120.00" },
    { name: "Basil", quantity: "500 g", value: "$25.00" },
  ],
  inProcess: [
    { name: "Olive Oil", order: "ORD-2024-045", expected: "Tomorrow", quantity: "20 L" },
    { name: "Salmon Fillet", order: "ORD-2024-046", expected: "In 2 days", quantity: "15 lb" },
    { name: "Mozzarella", order: "ORD-2024-047", expected: "Tomorrow", quantity: "10 kg" },
  ],
  sold: [
    { name: "Pasta Carbonara", qty: "32 plates", revenue: "$480.00", date: "Today" },
    { name: "Caesar Salad", qty: "18 plates", revenue: "$198.00", date: "Today" },
    { name: "Grilled Salmon", qty: "12 plates", revenue: "$264.00", date: "Today" },
    { name: "Tiramisu", qty: "25 portions", revenue: "$200.00", date: "Today" },
  ],
};

const Stock = () => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Stock Overview</h1>
        <p className="text-muted-foreground mt-1">In stock, in process & sold items</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-success" />
            <span className="text-sm text-muted-foreground">In Stock</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{stockData.inStock.length} items</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <Loader2 className="w-5 h-5 text-warning" />
            <span className="text-sm text-muted-foreground">In Process</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{stockData.inProcess.length} orders</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-primary" />
            <span className="text-sm text-muted-foreground">Sold Today</span>
          </div>
          <p className="text-2xl font-bold font-display text-foreground mt-2">{stockData.sold.length} items</p>
        </div>
      </div>

      <Tabs defaultValue="in-stock">
        <TabsList>
          <TabsTrigger value="in-stock">In Stock</TabsTrigger>
          <TabsTrigger value="in-process">In Process</TabsTrigger>
          <TabsTrigger value="sold">Product Finished</TabsTrigger>
        </TabsList>

        <TabsContent value="in-stock" className="mt-4 space-y-3">
          {stockData.inStock.map((item, i) => (
            <div key={i} className="bg-card rounded-lg border border-border p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-card-foreground">{item.name}</p>
                <p className="text-sm text-muted-foreground">{item.quantity}</p>
              </div>
              <span className="font-semibold text-foreground">{item.value}</span>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="in-process" className="mt-4 space-y-3">
          {stockData.inProcess.map((item, i) => (
            <div key={i} className="bg-card rounded-lg border border-border p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-card-foreground">{item.name}</p>
                <p className="text-sm text-muted-foreground">{item.order} · {item.quantity}</p>
              </div>
              <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">{item.expected}</Badge>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="sold" className="mt-4 space-y-3">
          {stockData.sold.map((item, i) => (
            <div key={i} className="bg-card rounded-lg border border-border p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-card-foreground">{item.name}</p>
                <p className="text-sm text-muted-foreground">{item.qty} · {item.date}</p>
              </div>
              <span className="font-semibold text-success">{item.revenue}</span>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Stock;
