import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Truck } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState } from "react";

interface Provider {
  id: number;
  name: string;
  contact: string;
  email: string;
  address: string;
  category: string;
  status: string;
}

const sampleProviders: Provider[] = [
  { id: 1, name: "Fresh Foods Co.", contact: "+1 555-0101", email: "orders@freshfoods.com", address: "123 Main St, Anytown USA", category: "Vegetables & Fruits", status: "Active" },
  { id: 2, name: "Ocean Catch Ltd.", contact: "+1 555-0102", email: "supply@oceancatch.com", address: "456 Ocean Ave, Seaville USA", category: "Seafood", status: "Active" },
  { id: 3, name: "Farm Direct", contact: "+1 555-0103", email: "info@farmdirect.com", address: "789 Farm Rd, Green Valley USA", category: "Dairy & Eggs", status: "Active" },
  { id: 4, name: "Grain Masters", contact: "+1 555-0104", email: "sales@grainmasters.com", address: "101 Grain St, Wheatfield USA", category: "Dry Goods", status: "Inactive" },
  { id: 5, name: "Premium Meats", contact: "+1 555-0105", email: "orders@premiummeats.com", address: "202 Meat Ln, Butcher Town USA", category: "Meat", status: "Active" },
];

const Providers = () => {
  const [search, setSearch] = useState("");
  const filtered = sampleProviders.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Providers</h1>
          <p className="text-muted-foreground mt-1">Manage your suppliers</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Add Provider</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search providers..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Provider</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="hidden md:table-cell">Contact</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead className="hidden lg:table-cell">Address</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((provider) => (
              <TableRow key={provider.id} className="cursor-pointer hover:bg-muted/50">
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-muted-foreground hidden sm:block" />
                    {provider.name}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">{provider.category}</TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">{provider.contact}</TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">{provider.email}</TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground">{provider.address}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={provider.status === "Active" ? "bg-success/10 text-success border-success/20" : "bg-muted text-muted-foreground"}>
                    {provider.status}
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

export default Providers;
