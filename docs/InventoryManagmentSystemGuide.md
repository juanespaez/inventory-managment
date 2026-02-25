# 📁 Inventory Management System — Developer Guide

## Table of Contents
- Project Structure (What You'll Actually Use)
- Core Technologies
- Creating a New Screen — Step by Step
- Good Practices & Code Organization
- Common Patterns
- Quick Reference

---

## Project Structure (What You'll Actually Use)

```text
src/
├── pages/                    # 🎯 COMPLETE SCREENS
│   ├── Dashboard.tsx         # Home screen with charts
│   ├── Inventory.tsx         # Inventory management
│   ├── Sales.tsx             # Sales records
│   ├── Products.tsx          # Product catalog
│   ├── Providers.tsx         # Supplier management
│   ├── Stock.tsx             # Stock control
│   ├── Costs.tsx             # Cost analysis
│   ├── PlateCalculator.tsx   # Recipe cost calculator
│   ├── Recipes.tsx           # Recipe management
│   ├── Notifications.tsx     # Alerts and notifications
│   ├── Login.tsx             # Authentication
│   └── NotFound.tsx          # 404 page
│
├── components/               # 🧩 REUSABLE PIECES
│   ├── AppLayout.tsx         # Main layout with sidebar (navigation)
│   ├── NavLink.tsx           # Navigation link component
│   └── ui/                   # Pre-built shadcn components
│       ├── button.tsx        # Don't modify these directly
│       ├── card.tsx          # Use them as-is
│       ├── dialog.tsx        # They're already styled
│       └── ... (40+ files)   # Just import and use
│
├── contexts/                 # 🌍 GLOBAL STATE
│   └── AuthContext.tsx       # User authentication (who is logged in)
│
├── hooks/                    # 🎣 REUSABLE LOGIC
│   ├── use-mobile.tsx        # Detects mobile devices
│   └── use-toast.ts          # Shows notifications
│   # You'll add your own hooks here
│
├── lib/                      # 🛠️ UTILITIES
│   └── utils.ts              # Helper functions (cn for CSS classes)
│
├── types/                    # 📝 TYPE DEFINITIONS (if you create it)
│   # You can add TypeScript types here
│
├── App.tsx                   # 🎬 MAIN APP (route configuration)
├── main.tsx                  # Entry point (rarely touch)
└── index.css                 # Global styles (Tailwind)
```

---

## Core Technologies

| Technology | Purpose | How You'll Use It |
|---|---|---|
| React | UI library | Writing components with JSX |
| TypeScript | Type safety | Defining props and data shapes |
| Tailwind CSS | Styling | Using utility classes |
| shadcn/ui | Pre-built components | Import from `@/components/ui` |
| React Router | Navigation | Routes and links |
| React Hook Form | Forms | Input handling + validation |
| Zod | Validation | Schema definitions |
| Recharts | Charts | Graphs in Dashboard |

---

## Creating a New Screen

### Step 1 — Plan Your Screen
- What data do I need?
- What actions can the user take?
- Can I reuse components?
- What logic/UI can be extracted?

---

### Step 2 — Create the Page File

Create `src/pages/Reports.tsx`:

```tsx
import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/AppLayout';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

interface ReportData {
  id: string;
  name: string;
  value: number;
  date: string;
}

const Reports = () => {
  const { toast } = useToast();
  const [data, setData] = useState<ReportData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState('week');

  useEffect(() => {
    fetchReportData();
  }, [dateRange]);

  const fetchReportData = async () => {
    setIsLoading(true);
    try {
      const mockData = [
        { id: '1', name: 'Report 1', value: 100, date: '2024-01-01' },
        { id: '2', name: 'Report 2', value: 200, date: '2024-01-02' },
      ];
      setData(mockData);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load reports",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = () => {
    toast({
      title: "Success",
      description: "Report exported successfully",
    });
  };

  return (
    <AppLayout>
      <div className="p-6 space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Reports</h1>
          <Button onClick={handleExport}>Export</Button>
        </div>

        <Card className="p-4">
          <select 
            value={dateRange} 
            onChange={(e) => setDateRange(e.target.value)}
            className="border rounded p-2"
          >
            <option value="week">Last Week</option>
            <option value="month">Last Month</option>
            <option value="year">Last Year</option>
          </select>
        </Card>

        <Card className="p-4">
          {isLoading ? (
            <div className="text-center py-8">Loading...</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Name</th>
                  <th className="text-left p-2">Value</th>
                  <th className="text-left p-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.map(item => (
                  <tr key={item.id} className="border-b hover:bg-gray-50">
                    <td className="p-2">{item.name}</td>
                    <td className="p-2">${item.value}</td>
                    <td className="p-2">{item.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </AppLayout>
  );
};

export default Reports;
```

---

### Step 3 — Add the Route

```tsx
import Reports from './pages/Reports';

<Route path="/reports" element={<Reports />} />
```

---

### Step 4 — Add Navigation Link

```tsx
<NavLink to="/reports">
  Reports
</NavLink>
```

---

## Good Practices & Code Organization

### Separation Rule

| Concern | Location |
|---|---|
| Layout | pages/ |
| Reusable UI | components/ |
| Business logic | hooks/ |
| Types | types/ |
| Constants | constants/ |
| API calls | services/ |

---

## Quick Reference

### Import Aliases
```tsx
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
```

### Tailwind Examples
```tsx
p-4
flex
justify-between
bg-blue-500
w-full
md:flex
```

---

## Summary — Workflow
1. Plan
2. Create page
3. Extract logic
4. Connect route
5. Test
6. Refine