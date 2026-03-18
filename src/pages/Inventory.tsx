import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const consumable = [
  { id: 1, name: "Tomatoes", quantity: "50 kg", minStock: "10 kg", status: "OK" },
  { id: 2, name: "Olive Oil", quantity: "2 L", minStock: "5 L", status: "Low" },
  { id: 3, name: "Chicken Breast", quantity: "30 kg", minStock: "8 kg", status: "OK" },
  { id: 4, name: "Flour", quantity: "100 lb", minStock: "20 lb", status: "OK" },
  { id: 5, name: "Mozzarella", quantity: "3 kg", minStock: "5 kg", status: "Low" },
];

const nonConsumable = [
  { id: 1, name: "Chef Knives Set", quantity: "5 sets", condition: "Good" },
  { id: 2, name: "Cutting Boards", quantity: "12 units", condition: "Fair" },
  { id: 3, name: "Frying Pans", quantity: "8 units", condition: "Good" },
  { id: 4, name: "Blender", quantity: "2 units", condition: "New" },
  { id: 5, name: "Storage Containers", quantity: "30 units", condition: "Good" },
];

const inmuebles = [
  { id: 1, name: "Industrial Oven", quantity: "2 units", condition: "Good", status: "OK" },
  { id: 2, name: "Refrigeration Chamber", quantity: "1 unit", condition: "Excellent", status: "OK" },
  { id: 3, name: "Stainless Steel Table", quantity: "6 units", condition: "Good", status: "Maintenance" },
];

const utensilios = [
  { id: 1, name: "Chef Knives Set", quantity: "5 sets", condition: "Good", status: "OK" },
  { id: 2, name: "Cutting Boards", quantity: "12 units", condition: "Fair", status: "Maintenance" },
  { id: 3, name: "Frying Pans", quantity: "8 units", condition: "Good", status: "OK" },
  { id: 4, name: "Blender", quantity: "2 units", condition: "New", status: "OK" },
];

const statusColor = (s: string) => {
  if (s === "OK") return "bg-success/10 text-success border-success/20";
  if (s === "Maintenance") return "bg-warning/10 text-warning border-warning/20";
  return "bg-muted text-muted-foreground";
};
const Inventory = () => {
  const [search, setSearch] = useState("");

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Inventory</h1>
          <p className="text-muted-foreground mt-1">Raw Material & non-consumable items</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Add Item</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search inventory..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs defaultValue="Raw-Material">
        <TabsList>
          <TabsTrigger value="Raw-Material">Raw Material</TabsTrigger>
          <TabsTrigger value="non-consumable">Non-Consumable</TabsTrigger>
        </TabsList>

        <TabsContent value="Raw-Material" className="mt-4">
          <div className="bg-card rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Min Stock</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consumable
                  .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
                  .map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.quantity}</TableCell>
                      <TableCell className="text-muted-foreground">{item.minStock}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColor(item.status)}>{item.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="non-consumable" className="mt-4">
          <Tabs defaultValue="utensilios">
            <TabsList>
              <TabsTrigger value="utensilios">Utensilios</TabsTrigger>
              <TabsTrigger value="inmuebles">Inmuebles</TabsTrigger>
            </TabsList>

            {/* UTENSILIOS */}
            <TabsContent value="utensilios" className="mt-4">
              <div className="bg-card rounded-xl border border-border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Condition</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {utensilios
                        .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
                        .map((item) => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell>{item.quantity}</TableCell>
                              <TableCell className="text-muted-foreground">{item.condition}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className={statusColor(item.status)}>
                                  {item.status}
                                </Badge>
                              </TableCell>
                            </TableRow>
                        ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {/* INMUEBLES */}
            <TabsContent value="inmuebles" className="mt-4">
              <div className="bg-card rounded-xl border border-border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Condition</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inmuebles
                        .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
                        .map((item) => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell>{item.quantity}</TableCell>
                              <TableCell className="text-muted-foreground">{item.condition}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className={statusColor(item.status)}>
                                  {item.status}
                                </Badge>
                              </TableCell>
                            </TableRow>
                        ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Inventory;
