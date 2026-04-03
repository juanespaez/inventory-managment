import { DollarSign, Truck, CreditCard, TrendingUp } from "lucide-react";

const costCategories = [
  { label: "Delivery / Domicile", amount: "$1,240", icon: Truck, change: "+5%" },
  { label: "Raw Materials", amount: "$8,450", icon: DollarSign, change: "+2%" },
  { label: "Utilities", amount: "$950", icon: CreditCard, change: "-3%" },
  { label: "Labor", amount: "$12,300", icon: TrendingUp, change: "+1%" },
];

const recentCosts = [
  { description: "Delivery fee - UberEats", amount: "$120", date: "Today" },
  { description: "Rappi commission", amount: "$85", date: "Today" },
  { description: "Delivery packaging", amount: "$200", date: "Yesterday" },
  { description: "Gas for deliveries", amount: "$60", date: "Yesterday" },
  { description: "Domicile driver salary", amount: "$450", date: "This week" },
];

const Costs = () => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Costs</h1>
        <p className="text-muted-foreground mt-1">Track expenses and delivery costs</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {costCategories.map((cat) => (
          <div key={cat.label} className="stat-card">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <cat.icon className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{cat.label}</p>
                <p className="text-xl font-bold font-display text-foreground">{cat.amount}</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">{cat.change} this month</p>
          </div>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold font-display text-card-foreground mb-4">Recent Costs</h2>
        <div className="space-y-3">
          {recentCosts.map((cost, i) => (
            <div key={i} className="flex items-center justify-between py-3 border-b border-border last:border-0">
              <div>
                <p className="text-sm font-medium text-card-foreground">{cost.description}</p>
                <p className="text-xs text-muted-foreground">{cost.date}</p>
              </div>
              <span className="font-semibold text-foreground">{cost.amount}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Costs;
