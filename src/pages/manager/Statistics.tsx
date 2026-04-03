import { useState, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
    LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
    TrendingUp, TrendingDown, DollarSign, ShoppingCart,
    AlertTriangle, Package,
} from "lucide-react";

// ─── Data ────────────────────────────────────────────────────────────────────

const salesData = [
    { mes: "Sep", ventas: 38500, meta: 40000 },
    { mes: "Oct", ventas: 42300, meta: 40000 },
    { mes: "Nov", ventas: 39800, meta: 42000 },
    { mes: "Dic", ventas: 58900, meta: 50000 },
    { mes: "Ene", ventas: 44200, meta: 45000 },
    { mes: "Feb", ventas: 47600, meta: 45000 },
    { mes: "Mar", ventas: 51200, meta: 48000 },
];

const mermaData = [
    { categoria: "Lácteos", merma: 8.2, valor: 1240 },
    { categoria: "Carnes", merma: 5.1, valor: 3680 },
    { categoria: "Verduras", merma: 14.7, valor: 890 },
    { categoria: "Panadería", merma: 6.3, valor: 560 },
    { categoria: "Bebidas", merma: 2.1, valor: 320 },
];

const providerSpend = [
    { name: "Dist. García", value: 12480 },
    { name: "Lácteos Valle", value: 8320 },
    { name: "Carnes Premium", value: 19650 },
    { name: "Verduras Coop.", value: 4230 },
];

const PIE_COLORS = [
    "hsl(var(--primary))",
    "hsl(var(--success))",
    "hsl(var(--warning))",
    "hsl(var(--destructive))",
];

const topProducts = [
    { producto: "Lomo de res", ingresos: 25560 },
    { producto: "Queso mozzarella", ingresos: 16830 },
    { producto: "Crema de leche", ingresos: 10350 },
    { producto: "Aceite de oliva", ingresos: 8265 },
    { producto: "Harina de trigo", ingresos: 5735 },
];

// ─── Stat Card ────────────────────────────────────────────────────────────────

interface StatCardProps {
    label: string;
    value: string;
    change: number;
    icon: React.ElementType;
    description?: string;
}

const StatCard = ({ label, value, change, icon: Icon, description }: StatCardProps) => (
    <div className="stat-card">
        <div className="flex items-start justify-between">
            <div>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-2xl font-bold font-display text-foreground mt-1">{value}</p>
                {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
            </div>
            <div className="p-2 rounded-lg bg-primary/10">
                <Icon className="w-5 h-5 text-primary" />
            </div>
        </div>
        <div className="mt-3 flex items-center gap-1">
            {change >= 0 ? (
                <TrendingUp className="w-3 h-3 text-success" />
            ) : (
                <TrendingDown className="w-3 h-3 text-destructive" />
            )}
            <span className={`text-xs font-medium ${change >= 0 ? "text-success" : "text-destructive"}`}>
        {change >= 0 ? "+" : ""}{change}%
      </span>
            <span className="text-xs text-muted-foreground ml-1">vs mes anterior</span>
        </div>
    </div>
);

// ─── Main ─────────────────────────────────────────────────────────────────────

const Statistics = () => {
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [period, setPeriod] = useState("7m");

    useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            try {
                await new Promise((r) => setTimeout(r, 700));
            } catch {
                toast({ title: "Error", description: "No se pudieron cargar las estadísticas", variant: "destructive" });
            } finally {
                setIsLoading(false);
            }
        };
        load();
    }, [period, toast]);

    if (isLoading) {
        return (
            <div className="space-y-6 animate-fade-in">
                <Skeleton className="h-8 w-48" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
                </div>
                <Skeleton className="h-80 w-full rounded-xl" />
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in">

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Statistics</h1>
                    <p className="text-muted-foreground mt-1">Visión general del negocio</p>
                </div>
                <Select value={period} onValueChange={setPeriod}>
                    <SelectTrigger className="w-full sm:w-40">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="1m">Último mes</SelectItem>
                        <SelectItem value="3m">3 meses</SelectItem>
                        <SelectItem value="7m">7 meses</SelectItem>
                        <SelectItem value="1y">Año completo</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Ventas del mes" value="$51,200" change={7.6} icon={DollarSign} description="Meta: $48,000" />
                <StatCard label="Compras totales" value="$44,680" change={-3.2} icon={ShoppingCart} description="4 proveedores activos" />
                <StatCard label="Merma estimada" value="7.3%" change={-1.4} icon={AlertTriangle} description="$6,690 en pérdidas" />
                <StatCard label="Productos activos" value="124" change={4.2} icon={Package} description="12 bajo stock mínimo" />
            </div>

            {/* Tabs */}
            <Tabs defaultValue="ventas">
                <TabsList className="grid grid-cols-3 w-full sm:w-auto">
                    <TabsTrigger value="ventas">Ventas</TabsTrigger>
                    <TabsTrigger value="merma">Merma</TabsTrigger>
                    <TabsTrigger value="proveedores">Proveedores</TabsTrigger>
                </TabsList>

                {/* ── Ventas ── */}
                <TabsContent value="ventas" className="space-y-4 mt-4">
                    <div className="bg-card rounded-xl border border-border p-4 md:p-6">
                        <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Ventas vs Meta mensual</h2>
                        <ResponsiveContainer width="100%" height={300}>
                            <LineChart data={salesData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                                <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, ""]} />
                                <Legend />
                                <Line type="monotone" dataKey="ventas" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} name="Ventas" />
                                <Line type="monotone" dataKey="meta" stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Meta" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="bg-card rounded-xl border border-border p-4 md:p-6">
                        <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Top productos por ingresos</h2>
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={topProducts} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis type="number" tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                                <YAxis dataKey="producto" type="category" tick={{ fontSize: 12 }} width={120} />
                                <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, "Ingresos"]} />
                                <Bar dataKey="ingresos" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </TabsContent>

                {/* ── Merma ── */}
                <TabsContent value="merma" className="space-y-4 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-card rounded-xl border border-border p-4 md:p-6">
                            <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">% Merma por categoría</h2>
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={mermaData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                    <XAxis dataKey="categoria" tick={{ fontSize: 11 }} />
                                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${v}%`} />
                                    <Tooltip formatter={(v: number) => [`${v}%`, "Merma"]} />
                                    <Bar dataKey="merma" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="bg-card rounded-xl border border-border p-4 md:p-6">
                            <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Valor perdido por categoría</h2>
                            <div className="space-y-4 mt-2">
                                {[...mermaData].sort((a, b) => b.valor - a.valor).map((item) => (
                                    <div key={item.categoria} className="space-y-1">
                                        <div className="flex justify-between text-sm">
                                            <span className="font-medium text-card-foreground">{item.categoria}</span>
                                            <span className="text-muted-foreground flex items-center gap-2">
                        ${item.valor.toLocaleString()}
                                                <Badge variant="destructive" className="text-xs">{item.merma}%</Badge>
                      </span>
                                        </div>
                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-destructive/70 rounded-full"
                                                style={{ width: `${(item.valor / 3680) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </TabsContent>

                {/* ── Proveedores ── */}
                <TabsContent value="proveedores" className="space-y-4 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-card rounded-xl border border-border p-4 md:p-6">
                            <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Distribución de compras</h2>
                            <ResponsiveContainer width="100%" height={280}>
                                <PieChart>
                                    <Pie
                                        data={providerSpend}
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={100}
                                        dataKey="value"
                                        nameKey="name"
                                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                        labelLine={true}
                                    >
                                        {providerSpend.map((_, index) => (
                                            <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, ""]} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="bg-card rounded-xl border border-border p-4 md:p-6">
                            <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Gasto por proveedor</h2>
                            <div className="space-y-5">
                                {providerSpend.map((p, index) => (
                                    <div key={p.name} className="flex items-center gap-3">
                                        <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: PIE_COLORS[index] }} />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between text-sm mb-1">
                                                <span className="font-medium text-card-foreground truncate">{p.name}</span>
                                                <span className="text-muted-foreground flex-shrink-0">${p.value.toLocaleString()}</span>
                                            </div>
                                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{
                                                        width: `${(p.value / 19650) * 100}%`,
                                                        backgroundColor: PIE_COLORS[index],
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
};

export default Statistics;