import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChefHat, Plus, Search } from "lucide-react";

const sampleRecipes = [
  { id: 1, name: "Pasta Carbonara", category: "Main", ingredients: 6, cost: "$4.50", portions: 1 },
  { id: 2, name: "Caesar Salad", category: "Starter", ingredients: 8, cost: "$3.20", portions: 1 },
  { id: 3, name: "Grilled Salmon", category: "Main", ingredients: 5, cost: "$8.00", portions: 1 },
  { id: 4, name: "Tiramisu", category: "Dessert", ingredients: 7, cost: "$3.80", portions: 4 },
  { id: 5, name: "Tomato Soup", category: "Starter", ingredients: 4, cost: "$2.10", portions: 6 },
  { id: 6, name: "Beef Burger", category: "Main", ingredients: 9, cost: "$5.50", portions: 1 },
];

const Recipes = () => {
  const [search, setSearch] = useState("");
  const filtered = sampleRecipes.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Recipes</h1>
          <p className="text-muted-foreground mt-1">Manage your restaurant recipes</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-2" />Add Recipe</Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search recipes..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((recipe) => (
          <div key={recipe.id} className="stat-card cursor-pointer">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <ChefHat className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-card-foreground truncate">{recipe.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{recipe.category}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{recipe.ingredients} ingredients</span>
              <span className="font-semibold text-foreground">{recipe.cost}</span>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">Portions: {recipe.portions}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Recipes;
