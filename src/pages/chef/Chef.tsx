import { useOrders } from "@/contexts/OrdersContext.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog.tsx";
import { Flame, CheckCircle2, Clock, ChevronRight, SlidersHorizontal, ShieldAlert } from "lucide-react";

const formatElapsed = (isoDate: string) => {
  const mins = Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000);
  if (mins < 1) return "hace un momento";
  if (mins === 1) return "hace 1 min";
  return `hace ${mins} min`;
};

export default function Chef() {
  const {
    tables,
    orders,
    shiftConfirmed,
    shiftRecommendation,
    confirmShift,
    startOrderPreparation,
    markOrderReady,
    closeShift,
  } = useOrders();

  const getTableNumber = (tableId: string) =>
    tables.find((t) => t.id === tableId)?.number ?? "?";

  const incomingOrders = orders.filter((o) => o.items.some((i) => i.status === "PENDIENTE"));
  const inProgressOrders = orders.filter((o) => o.items.some((i) => i.status === "EN_PREPARACION"));

  return (
    <div className="animate-fade-in flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Flame className="w-7 h-7 text-orange-500" />
        <h1 className="text-2xl font-bold font-display">Cocina</h1>
      </div>

      {/* Shift recommendation banner */}
      {!shiftConfirmed && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Recomendación de turno — {shiftRecommendation.day}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Trasladar de bodega a elaboración:</p>
            <ul className="space-y-1.5">
              {shiftRecommendation.items.map((item) => (
                <li key={item.ingredient} className="flex items-center gap-2 text-sm">
                  <ChevronRight className="w-4 h-4 text-primary shrink-0" />
                  <span className="font-semibold">{item.qty}</span>
                  <span className="text-muted-foreground">de {item.ingredient}</span>
                </li>
              ))}
            </ul>
            <Button size="lg" className="w-full h-14 text-base" onClick={confirmShift}>
              <CheckCircle2 className="w-5 h-5 mr-2" />
              Confirmar traslado
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Incoming orders */}
      <section>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          Pedidos Entrantes
          {incomingOrders.length > 0 && (
            <Badge variant="destructive">{incomingOrders.length}</Badge>
          )}
        </h2>
        {incomingOrders.length === 0 ? (
          <p className="text-muted-foreground text-sm">Sin pedidos pendientes</p>
        ) : (
          <div className="grid gap-3">
            {incomingOrders.map((order) => {
              const pendingItems = order.items.filter((i) => i.status === "PENDIENTE");
              return (
                <Card key={order.id}>
                  <CardContent className="pt-4 pb-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xl">Mesa {getTableNumber(order.tableId)}</span>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Clock className="w-3.5 h-3.5" />
                        {formatElapsed(order.createdAt)}
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {pendingItems.map((item) => (
                        <li key={item.id} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span>{item.name}</span>
                            <Badge variant="secondary">×{item.qty}</Badge>
                          </div>
                          {item.pickyNote && (
                            <p className="flex items-center gap-1 text-xs text-amber-600">
                              <SlidersHorizontal className="w-3 h-3 shrink-0" />
                              {item.pickyNote}
                            </p>
                          )}
                          {item.allergyNote && (
                            <p className="flex items-center gap-1 text-xs font-semibold text-red-600">
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                              ⚠ {item.allergyNote}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                    <Button
                      size="lg"
                      className="w-full h-14 text-base bg-green-600 hover:bg-green-700"
                      onClick={() => startOrderPreparation(order.id)}
                    >
                      Preparando
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* In-progress orders */}
      <section>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          En Preparación
          {inProgressOrders.length > 0 && (
            <Badge className="bg-orange-500 hover:bg-orange-500">{inProgressOrders.length}</Badge>
          )}
        </h2>
        {inProgressOrders.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nada en preparación</p>
        ) : (
          <div className="grid gap-3">
            {inProgressOrders.map((order) => {
              const inPrepItems = order.items.filter((i) => i.status === "EN_PREPARACION");
              return (
                <Card key={order.id} className="border-orange-200">
                  <CardContent className="pt-4 pb-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xl">Mesa {getTableNumber(order.tableId)}</span>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Clock className="w-3.5 h-3.5" />
                        {formatElapsed(order.createdAt)}
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {inPrepItems.map((item) => (
                        <li key={item.id} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span>{item.name}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary">×{item.qty}</Badge>
                              <Badge className="bg-orange-500 hover:bg-orange-500 text-white text-xs">
                                EN PREP.
                              </Badge>
                            </div>
                          </div>
                          {item.pickyNote && (
                            <p className="flex items-center gap-1 text-xs text-amber-600">
                              <SlidersHorizontal className="w-3 h-3 shrink-0" />
                              {item.pickyNote}
                            </p>
                          )}
                          {item.allergyNote && (
                            <p className="flex items-center gap-1 text-xs font-semibold text-red-600">
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                              ⚠ {item.allergyNote}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full h-14 text-base border-orange-300 text-orange-700 hover:bg-orange-50"
                      onClick={() => markOrderReady(order.id)}
                    >
                      Plato listo
                      <span className="ml-2 text-xs text-muted-foreground font-normal">(opcional)</span>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Sticky close shift bar — stays at bottom of the main scroll area, not full viewport */}
      <div className="sticky bottom-0 -mx-4 md:-mx-6 px-4 md:px-6 py-4 bg-background border-t border-border">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="lg" className="w-full h-14 text-base">
              Cerrar turno
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Cerrar turno?</AlertDialogTitle>
              <AlertDialogDescription>
                El sistema calculará la merma automáticamente. Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={closeShift}>Confirmar cierre</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
