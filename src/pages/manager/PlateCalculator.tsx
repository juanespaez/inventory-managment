import { Calculator, ChefHat } from "lucide-react";

const plateEstimates = [
  { recipe: "Pasta Carbonara", available: 42, limiting: "Spaghetti (2kg left)", cost: "$4.50/plate" },
  { recipe: "Caesar Salad", available: 28, limiting: "Romaine Lettuce (3kg left)", cost: "$3.20/plate" },
  { recipe: "Grilled Salmon", available: 0, limiting: "Salmon Fillet (Out of stock)", cost: "$8.00/plate" },
  { recipe: "Tiramisu", available: 15, limiting: "Mascarpone (1.5kg left)", cost: "$3.80/plate" },
  { recipe: "Tomato Soup", available: 60, limiting: "Heavy Cream (3L left)", cost: "$2.10/plate" },
  { recipe: "Beef Burger", available: 22, limiting: "Burger Buns (22 left)", cost: "$5.50/plate" },
];

const PlateCalculator = () => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Plate Calculator</h1>
        <p className="text-muted-foreground mt-1">Estimate servings based on current inventory</p>
      </div>

      <div className="stat-card inline-flex items-center gap-3">
        <Calculator className="w-5 h-5 text-primary" />
        <div>
          <p className="text-sm text-muted-foreground">Total Plates Available</p>
          <p className="text-2xl font-bold font-display text-foreground">
            {plateEstimates.reduce((sum, p) => sum + p.available, 0)} plates
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {plateEstimates.map((plate) => (
          <div key={plate.recipe} className="stat-card">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <ChefHat className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-card-foreground">{plate.recipe}</h3>
                <p className="text-2xl font-bold font-display text-foreground mt-1">
                  {plate.available} <span className="text-sm font-normal text-muted-foreground">plates</span>
                </p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-border">
              <p className="text-xs text-muted-foreground">Limiting factor:</p>
              <p className={`text-sm font-medium ${plate.available === 0 ? "text-destructive" : "text-card-foreground"}`}>
                {plate.limiting}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Cost: {plate.cost}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PlateCalculator;
