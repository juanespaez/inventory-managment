import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Search, Package, Download, TrendingUp } from "lucide-react";

interface Purchase {
    id: string;
    date: string;
    provider: string;
    address: string;
    providerId: string;
    product: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    total: number;
    status: "pagado" | "pendiente" | "cancelado";
}

interface ProviderSummary {
    id: string;
    name: string;
    totalPurchases: number;
    totalAmount: number;
}

const MOCK_PURCHASES: Purchase[] = [
    { id: "1", date: "2024-03-10", provider: "Distribuidora García", address: "789 Farm Rd, Green Valley USA", providerId: "p1", product: "Harina de trigo", quantity: 50, unit: "kg", unitPrice: 18.5, total: 925, status: "pagado" },
    { id: "2", date: "2024-03-08", provider: "Lácteos del Valle",address: "789 Farm Rd, Red Valley USA", providerId: "p2", product: "Queso mozzarella", quantity: 20, unit: "kg", unitPrice: 85, total: 1700, status: "pagado" },
    { id: "3", date: "2024-03-07", provider: "Distribuidora García",address: "69 Farm Rd, Green Valley USA", providerId: "p1", product: "Azúcar refinada", quantity: 30, unit: "kg", unitPrice: 22, total: 660, status: "pendiente" },
    { id: "4", date: "2024-03-05", provider: "Carnes Premium S.A.",address: "789 Farm Rd, Green Alley USA", providerId: "p3", product: "Lomo de res", quantity: 15, unit: "kg", unitPrice: 180, total: 2700, status: "pagado" },
    { id: "5", date: "2024-03-03", provider: "Lácteos del Valle",address: "789 Farm Rod, Green Valley USA", providerId: "p2", product: "Crema de leche", quantity: 10, unit: "lt", unitPrice: 45, total: 450, status: "pendiente" },
    { id: "6", date: "2024-02-28", provider: "Carnes Premium S.A.",address: "789 House Rd, Green Valley USA", providerId: "p3", product: "Pollo entero", quantity: 25, unit: "kg", unitPrice: 65, total: 1625, status: "cancelado" },
    { id: "7", date: "2024-02-25", provider: "Distribuidora García",address: "78909 Farm Rd, Green Valley USA", providerId: "p1", product: "Aceite de oliva", quantity: 12, unit: "lt", unitPrice: 95, total: 1140, status: "pagado" },
    { id: "8", date: "2024-02-22", provider: "Verduras Frescas Coop.",address: "789 Farm Rd, Green Valley Wakanda", providerId: "p4", product: "Tomate cherry", quantity: 8, unit: "kg", unitPrice: 35, total: 280, status: "pagado" },
];

const MOCK_PROVIDERS: ProviderSummary[] = [
    { id: "p1", name: "Distribuidora García", totalPurchases: 15, totalAmount: 12480 },
    { id: "p2", name: "Lácteos del Valle", totalPurchases: 9, totalAmount: 8320 },
    { id: "p3", name: "Carnes Premium S.A.", totalPurchases: 7, totalAmount: 19650 },
    { id: "p4", name: "Verduras Frescas Coop.", totalPurchases: 11, totalAmount: 4230 },
];

const statusVariant: Record<string, "default" | "secondary" | "destructive"> = {
    pagado: "default",
    pendiente: "secondary",
    cancelado: "destructive",
};

const getProviderEval = (providerId: string): number => {
    // Implement your evaluation logic here.
    // This is a placeholder for demonstration purposes.
    const providerScores: Record<string, number> = {
        p1: 8, // Distribuidora García
        p2: 7, // Lácteos del Valle
        p3: 9, // Carnes Premium S.A.
        p4: 6, // Verduras Frescas Coop.
    };
    return providerScores[providerId] || 5; // Default to 5 if provider not found
};

const PurchaseHistory = () => {
    const { toast } = useToast();
    const [purchases, setPurchases] = useState<Purchase[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [selectedProvider, setSelectedProvider] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            try {
                await new Promise((r) => setTimeout(r, 700));
                setPurchases(MOCK_PURCHASES);
            } catch {
                toast({ title: "Error", description: "No se pudo cargar el historial", variant: "destructive" });
            } finally {
                setIsLoading(false);
            }
        };
        load();
    }, [toast]);

    const filtered = purchases.filter((p) => {
        const matchSearch =
            p.product.toLowerCase().includes(search.toLowerCase()) ||
            p.provider.toLowerCase().includes(search.toLowerCase());
        const matchProvider = selectedProvider === "all" || p.providerId === selectedProvider;
        const matchStatus = selectedStatus === "all" || p.status === selectedStatus;
        return matchSearch && matchProvider && matchStatus;
    });

    const totalFiltered = filtered.reduce((sum, p) => sum + p.total, 0);

    if (isLoading) {
        return (
            <div className="space-y-6 animate-fade-in">
                <Skeleton className="h-8 w-64" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
                </div>
                <Skeleton className="h-96 w-full rounded-xl" />
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Purchase History</h1>
                    <p className="text-muted-foreground mt-1">Registro de compras por proveedor</p>
                </div>
                <Button variant="outline" className="gap-2 w-full sm:w-auto">
                    <Download className="h-4 w-4" />
                    Exportar
                </Button>
            </div>

            {/* Provider summary cards - clickable to filter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {MOCK_PROVIDERS.map((prov) => (
                    <div
                        key={prov.id}
                        onClick={() => setSelectedProvider(selectedProvider === prov.id ? "all" : prov.id)}
                        className={`stat-card cursor-pointer transition-all border-2 ${
                            selectedProvider === prov.id ? "border-primary" : "border-transparent"
                        }`}
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-sm text-muted-foreground">{prov.name}</p>
                                <p className="text-2xl font-bold font-display text-foreground mt-1">
                                    ${prov.totalAmount.toLocaleString()}
                                </p>
                            </div>
                            <div className="p-2 rounded-lg bg-primary/10">
                                <Package className="w-5 h-5 text-primary" />
                            </div>
                        </div>
                        <div className="mt-3 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-success" />
                            <span className="text-xs font-medium text-success">{prov.totalPurchases} compras</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-card rounded-xl border border-border p-4">
                <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar por producto o proveedor..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                    <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                        <SelectTrigger className="w-full sm:w-52">
                            <SelectValue placeholder="Proveedor" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos los proveedores</SelectItem>
                            {MOCK_PROVIDERS.map((p) => (
                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                        <SelectTrigger className="w-full sm:w-40">
                            <SelectValue placeholder="Estado" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos</SelectItem>
                            <SelectItem value="pagado">Pagado</SelectItem>
                            <SelectItem value="pendiente">Pendiente</SelectItem>
                            <SelectItem value="cancelado">Cancelado</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Table */}
            <div className="bg-card rounded-xl border border-border overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">{filtered.length} registros</p>
                    <p className="font-semibold text-card-foreground">
                        Total: <span className="text-primary">${totalFiltered.toLocaleString()}</span>
                    </p>
                </div>
                {filtered.length === 0 ? (
                    <div className="text-center py-16 text-muted-foreground">
                        <Package className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p>No se encontraron compras</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Proveedor</TableHead>
                                    <TableHead>Producto</TableHead>
                                    <TableHead>Address</TableHead>
                                    <TableHead className="text-right">Cantidad</TableHead>
                                    <TableHead className="text-right">P. Unit.</TableHead>
                                    <TableHead className="text-right">Total</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead>Eval</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filtered.map((p) => (
                                    <TableRow key={p.id} className="hover:bg-muted/50">
                                        <TableCell className="text-sm text-muted-foreground">{p.date}</TableCell>
                                        <TableCell className="font-medium text-sm">{p.provider}</TableCell>
                                        <TableCell className="text-sm">{p.address}</TableCell>
                                        <TableCell className="text-sm">{p.product}</TableCell>
                                        <TableCell className="text-right text-sm">{p.quantity} {p.unit}</TableCell>
                                        <TableCell className="text-right text-sm">${p.unitPrice}</TableCell>
                                        <TableCell className="text-right font-semibold">${p.total.toLocaleString()}</TableCell>
                                        <TableCell>
                                            <Badge variant={statusVariant[p.status]}>{p.status}</Badge>
                                        </TableCell>
                                        <TableCell className="text-sm">{getProviderEval(p.providerId)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PurchaseHistory;