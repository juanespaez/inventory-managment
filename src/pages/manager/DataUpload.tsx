import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Upload, FileSpreadsheet, CheckCircle, XCircle, AlertCircle,
} from "lucide-react";
import { api, ImportLogRow, ImportResult } from "@/lib/api";

const TEMPLATE_HEADERS = ["provider_name", "product_name", "quantity", "unit_price", "date", "status"];

const downloadTemplate = () => {
  const sample = [
    TEMPLATE_HEADERS.join(","),
    "Distribuidora García,Pollo,10,8000,2026-04-20,pagado",
    "Lácteos del Valle,Queso mozzarella,5,15000,2026-04-21,pendiente",
  ].join("\n");
  const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "plantilla_compras.csv";
  a.click();
  URL.revokeObjectURL(url);
};

const DataUpload = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lastResult, setLastResult] = useState<ImportResult | null>(null);

  const { data: logs = [] } = useQuery<ImportLogRow[]>({
    queryKey: ["import-logs"],
    queryFn: () => api.imports.logs(),
  });

  const upload = useMutation({
    mutationFn: (file: File) => api.imports.purchases(file),
    onSuccess: (result) => {
      setLastResult(result);
      qc.invalidateQueries({ queryKey: ["import-logs"] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
      toast({
        title: "Importación completada",
        description: `${result.rows_imported} filas insertadas, ${result.errors.length} errores`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast({ title: "Formato inválido", description: "Solo se aceptan archivos CSV.", variant: "destructive" });
      return;
    }
    upload.mutate(file);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">Importar datos</h1>
        <p className="text-muted-foreground mt-1">Carga compras desde un archivo CSV</p>
      </div>

      <div className="bg-card rounded-xl border border-border p-4 md:p-6">
        <h2 className="text-sm font-semibold text-card-foreground mb-2">Formato esperado (CSV de compras)</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Columnas requeridas: <code className="px-1 py-0.5 rounded bg-muted">{TEMPLATE_HEADERS.join(", ")}</code>
        </p>
        <ul className="text-xs text-muted-foreground space-y-1 mb-3 list-disc list-inside">
          <li><code>status</code> debe ser uno de: pendiente, pagado, cancelado</li>
          <li><code>date</code> en formato YYYY-MM-DD (vacío = hoy)</li>
          <li><code>provider_name</code> y <code>product_name</code> deben coincidir con registros existentes</li>
          <li>Compras con status <strong>pagado</strong> generan automáticamente un lote en bodega</li>
        </ul>
        <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Descargar plantilla
        </Button>
      </div>

      <div
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFiles(e.dataTransfer.files); }}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        className={`rounded-xl border-2 border-dashed transition-all ${
          isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 bg-card"
        }`}
      >
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-4">
          <div className={`h-16 w-16 rounded-2xl flex items-center justify-center transition-all ${isDragging ? "bg-primary/20 scale-110" : "bg-muted"}`}>
            <Upload className={`h-7 w-7 ${isDragging ? "text-primary" : "text-muted-foreground"}`} />
          </div>
          <div>
            <p className="font-semibold text-lg text-foreground">Arrastra el CSV de compras aquí</p>
            <p className="text-muted-foreground text-sm mt-1">o haz clic para seleccionar</p>
          </div>
          <Button onClick={() => inputRef.current?.click()} disabled={upload.isPending} className="gap-2">
            <Upload className="h-4 w-4" />
            {upload.isPending ? "Procesando..." : "Seleccionar archivo"}
          </Button>
          <p className="text-xs text-muted-foreground">CSV únicamente — Máx. 25 MB</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {lastResult && (
        <div className="bg-card rounded-xl border border-border p-4 md:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-success" />
            <h2 className="text-lg font-semibold font-display text-card-foreground">Resultado</h2>
          </div>
          <div className="text-sm space-y-1">
            <p><span className="text-muted-foreground">Archivo:</span> {lastResult.file_name}</p>
            <p><span className="text-muted-foreground">Filas insertadas:</span> <span className="font-semibold text-success">{lastResult.rows_imported}</span></p>
            <p><span className="text-muted-foreground">Errores:</span> <span className={`font-semibold ${lastResult.errors.length ? "text-destructive" : "text-muted-foreground"}`}>{lastResult.errors.length}</span></p>
          </div>
          {lastResult.errors.length > 0 && (
            <div className="space-y-1 mt-2">
              {lastResult.errors.map((e, i) => (
                <div key={i} className="text-xs text-destructive flex items-start gap-2">
                  <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                  <span>Fila {e.row}: {e.error}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold font-display text-foreground">Historial</h2>
        {logs.length === 0 ? (
          <p className="text-muted-foreground text-sm">No se encontraron resultados.</p>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-5 w-5 text-success" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <p className="font-medium text-sm text-card-foreground truncate">{log.file_name}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      {log.errors.length === 0 ? (
                        <Badge variant="default" className="gap-1"><CheckCircle className="h-3 w-3" />Exitoso</Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />{log.errors.length} errores</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-3 mt-1 flex-wrap">
                    <p className="text-xs text-muted-foreground">{log.rows_imported} filas</p>
                    <p className="text-xs text-muted-foreground">{new Date(log.imported_at).toLocaleString("es-CO")}</p>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default DataUpload;
