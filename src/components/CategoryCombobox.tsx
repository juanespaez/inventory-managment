import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, CategoryRow } from "@/lib/api";

interface Props {
  entityType: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}

const CategoryCombobox = ({ entityType, value, onChange, placeholder = "Seleccionar categoría", className }: Props) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: categories = [] } = useQuery<CategoryRow[]>({
    queryKey: ["categories", entityType],
    queryFn: () => api.categories.list(entityType),
  });

  const filtered = categories.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));
  const showCreate = search.trim() && !categories.some((c) => c.name.toLowerCase() === search.toLowerCase());

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className="truncate">{value || placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput
            placeholder="Buscar categoría..."
            value={search}
            onValueChange={setSearch}
            className="h-9"
          />
          <CommandList>
            {filtered.length === 0 && !showCreate && (
              <CommandEmpty>Sin resultados.</CommandEmpty>
            )}
            <CommandGroup>
              {filtered.map((c) => (
                <CommandItem
                  key={c.id}
                  value={c.name}
                  onSelect={() => { onChange(c.name); setSearch(""); setOpen(false); }}
                >
                  <Check className={cn("mr-2 h-3.5 w-3.5", value === c.name ? "opacity-100" : "opacity-0")} />
                  {c.name}
                </CommandItem>
              ))}
              {showCreate && (
                <CommandItem
                  value={`__create__${search}`}
                  onSelect={() => { onChange(search.trim()); setSearch(""); setOpen(false); }}
                  className="text-primary"
                >
                  <span className="mr-2 font-bold">+</span>
                  Usar &quot;{search.trim()}&quot;
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default CategoryCombobox;
