import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
    Upload, FileText, FileSpreadsheet, File,
    CheckCircle, XCircle, Clock, Trash2, AlertCircle,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type FileStatus = "pending" | "processing" | "success" | "error";
type DataType = "ventas" | "inventario" | "compras" | "proveedores" | "recetas";

interface UploadedFile {
    id: string;
    name: string;
    size: number;
    type: string;
    status: FileStatus;
    dataType: DataType;
    progress: number;
    rows?: number;
    error?: string;
    uploadedAt: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ACCEPTED_MIME_TYPES: Record<string, { label: string; icon: React.ElementType; color: string }> = {
    "text/csv": { label: "CSV", icon: FileSpreadsheet, color: "text-success" },
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { label: "Excel", icon: FileSpreadsheet, color: "text-success" },
    "application/vnd.ms-excel": { label: "Excel", icon: FileSpreadsheet, color: "text-success" },
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { label: "Word", icon: FileText, color: "text-primary" },
    "application/json": { label: "JSON", icon: File, color: "text-warning" },
};

const DATA_TYPES: { value: DataType; label: string }[] = [
    { value: "ventas", label: "Ventas" },
    { value: "inventario", label: "Inventario" },
    { value: "compras", label: "Compras" },
    { value: "proveedores", label: "Proveedores" },
    { value: "recetas", label: "Recetas" },
];

const MOCK_HISTORY: UploadedFile[] = [
    { id: "h1", name: "ventas_febrero.csv", size: 24800, type: "text/csv", status: "success", dataType: "ventas", progress: 100, rows: 342, uploadedAt: "2024-03-01 14:22" },
    { id: "h2", name: "inventario_general.xlsx", size: 87200, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", status: "success", dataType: "inventario", progress: 100, rows: 891, uploadedAt: "2024-02-28 09:15" },
    { id: "h3", name: "proveedores_Q1.json", size: 12100, type: "application/json", status: "error", dataType: "proveedores", progress: 100, error: "Formato de campos inválido", uploadedAt: "2024-02-25 16:40" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const FileIcon = ({ mimeType, className }: { mimeType: string; className?: string }) => {
    const config = ACCEPTED_MIME_TYPES[mimeType];
    const Icon = config?.icon ?? File;
    return <Icon className={`${config?.color ?? "text-muted-foreground"} ${className}`} />;
};

const StatusBadge = ({ status }: { status: FileStatus }) => {
    const configs: Record<FileStatus, { label: string; variant: "default" | "secondary" | "destructive"; icon: React.ElementType }> = {
        pending:    { label: "Pendiente",   variant: "secondary",    icon: Clock },
        processing: { label: "Procesando",  variant: "secondary",    icon: Clock },
        success:    { label: "Exitoso",     variant: "default",      icon: CheckCircle },
        error:      { label: "Error",       variant: "destructive",  icon: XCircle },
    };
    const { label, variant, icon: Icon } = configs[status];
    return (
        <Badge variant={variant} className="gap-1 shrink-0">
            <Icon className="h-3 w-3" />
            {label}
        </Badge>
    );
};

// ─── Main ─────────────────────────────────────────────────────────────────────

const DataUpload = () => {
    const { toast } = useToast();
    const inputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [defaultDataType, setDefaultDataType] = useState<DataType>("ventas");

    // eslint-disable-next-line react-hooks/exhaustive-deps
    const simulateUpload = (fileId: string) => {
        let progress = 0;
        const interval = setInterval(() => {
            progress += Math.random() * 20 + 10;
            if (progress >= 100) {
                clearInterval(interval);
                setFiles((prev) =>
                    prev.map((f) =>
                        f.id === fileId
                            ? { ...f, progress: 100, status: "success", rows: Math.floor(Math.random() * 500) + 50 }
                            : f
                    )
                );
                toast({ title: "Archivo procesado", description: "Los datos fueron cargados correctamente." });
            } else {
                setFiles((prev) =>
                    prev.map((f) =>
                        f.id === fileId ? { ...f, progress: Math.round(progress), status: "processing" } : f
                    )
                );
            }
        }, 250);
    };

    const addFiles = useCallback((rawFiles: FileList) => {
        const newFiles: UploadedFile[] = [];
        Array.from(rawFiles).forEach((file) => {
            if (!Object.keys(ACCEPTED_MIME_TYPES).includes(file.type)) {
                toast({ title: "Formato no soportado", description: `"${file.name}" no es un formato válido.`, variant: "destructive" });
                return;
            }
            const id = `${Date.now()}-${Math.random()}`;
            newFiles.push({
                id,
                name: file.name,
                size: file.size,
                type: file.type,
                status: "pending",
                dataType: defaultDataType,
                progress: 0,
                uploadedAt: new Date().toLocaleString("es-CO"),
            });
            setTimeout(() => simulateUpload(id), 400);
        });
        if (newFiles.length > 0) setFiles((prev) => [...newFiles, ...prev]);
    }, [defaultDataType, simulateUpload, toast]);

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        addFiles(e.dataTransfer.files);
    };

    const removeFile = (id: string) => setFiles((prev) => prev.filter((f) => f.id !== id));

    const updateDataType = (id: string, dataType: DataType) =>
        setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, dataType } : f)));

    return (
        <div className="space-y-6 animate-fade-in">

            {/* Header */}
            <div>
                <h1 className="text-2xl md:text-3xl font-bold font-display text-foreground">DataUpload</h1>
                <p className="text-muted-foreground mt-1">Importa archivos CSV, Excel, Word o JSON</p>
            </div>

            {/* Format chips */}
            <div className="flex flex-wrap gap-2">
                {[
                    { label: "CSV", icon: FileSpreadsheet, color: "text-success" },
                    { label: "Excel (.xlsx)", icon: FileSpreadsheet, color: "text-success" },
                    { label: "Word (.docx)", icon: FileText, color: "text-primary" },
                    { label: "JSON", icon: File, color: "text-warning" },
                ].map(({ label, icon: Icon, color }) => (
                    <div key={label} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card text-sm text-card-foreground">
                        <Icon className={`h-3.5 w-3.5 ${color}`} />
                        {label}
                    </div>
                ))}
            </div>

            {/* Drop Zone */}
            <div
                onDrop={onDrop}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                className={`rounded-xl border-2 border-dashed transition-all ${
                    isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 bg-card"
                }`}
            >
                <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-4">
                    <div className={`h-16 w-16 rounded-2xl flex items-center justify-center transition-all ${isDragging ? "bg-primary/20 scale-110" : "bg-muted"}`}>
                        <Upload className={`h-7 w-7 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <div>
                        <p className="font-semibold text-lg text-foreground">Arrastra archivos aquí</p>
                        <p className="text-muted-foreground text-sm mt-1">o selecciona el tipo de dato y haz clic para explorar</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 items-center">
                        <Select value={defaultDataType} onValueChange={(v) => setDefaultDataType(v as DataType)}>
                            <SelectTrigger className="w-44">
                                <SelectValue placeholder="Tipo de dato" />
                            </SelectTrigger>
                            <SelectContent>
                                {DATA_TYPES.map((dt) => (
                                    <SelectItem key={dt.value} value={dt.value}>{dt.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button onClick={() => inputRef.current?.click()} className="gap-2 w-full sm:w-auto">
                            <Upload className="h-4 w-4" />
                            Seleccionar archivos
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">CSV, Excel (.xlsx), Word (.docx), JSON — Máx. 25 MB por archivo</p>
                </div>
            </div>

            <input
                ref={inputRef}
                type="file"
                multiple
                accept=".csv,.xlsx,.xls,.docx,.json"
                className="hidden"
                onChange={(e) => e.target.files && addFiles(e.target.files)}
            />

            {/* Active uploads */}
            {files.length > 0 && (
                <div className="space-y-3">
                    <h2 className="text-lg font-semibold font-display text-foreground">Archivos en cola</h2>
                    {files.map((file) => (
                        <div key={file.id} className="bg-card rounded-xl border border-border p-4">
                            <div className="flex items-start gap-3">
                                <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                                    <FileIcon mimeType={file.type} className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0 space-y-2">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="font-medium text-sm text-card-foreground truncate">{file.name}</p>
                                            <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <Select
                                                value={file.dataType}
                                                onValueChange={(v) => updateDataType(file.id, v as DataType)}
                                                disabled={file.status === "processing"}
                                            >
                                                <SelectTrigger className="h-7 text-xs w-36">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {DATA_TYPES.map((dt) => (
                                                        <SelectItem key={dt.value} value={dt.value}>{dt.label}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <StatusBadge status={file.status} />
                                            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => removeFile(file.id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                    {(file.status === "processing" || file.status === "pending") && (
                                        <Progress value={file.progress} className="h-1.5" />
                                    )}
                                    {file.status === "success" && file.rows && (
                                        <p className="text-xs text-success">✓ {file.rows} filas importadas correctamente</p>
                                    )}
                                    {file.status === "error" && file.error && (
                                        <p className="text-xs text-destructive flex items-center gap-1">
                                            <AlertCircle className="h-3 w-3" />{file.error}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* History */}
            <div className="space-y-3">
                <h2 className="text-lg font-semibold font-display text-foreground">Historial de cargas</h2>
                {MOCK_HISTORY.map((file) => (
                    <div key={file.id} className="bg-card rounded-xl border border-border p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                                <FileIcon mimeType={file.type} className="h-5 w-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                    <p className="font-medium text-sm text-card-foreground truncate">{file.name}</p>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Badge variant="secondary" className="text-xs">
                                            {DATA_TYPES.find((d) => d.value === file.dataType)?.label}
                                        </Badge>
                                        <StatusBadge status={file.status} />
                                    </div>
                                </div>
                                <div className="flex gap-3 mt-1 flex-wrap">
                                    <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                                    {file.rows && <p className="text-xs text-muted-foreground">{file.rows} filas</p>}
                                    <p className="text-xs text-muted-foreground">{file.uploadedAt}</p>
                                </div>
                                {file.error && (
                                    <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                                        <AlertCircle className="h-3 w-3" />{file.error}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

        </div>
    );
};

export default DataUpload;