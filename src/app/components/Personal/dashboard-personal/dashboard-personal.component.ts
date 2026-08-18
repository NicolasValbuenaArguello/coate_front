import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface BackendRow {
  categoria: string;
  [grado: string]: string | number;
}

interface BackendPayload {
  grados: string[];
  data: BackendRow[];
}

interface ValorPorGrado {
  grado: string;
  valor: number;
  ancho: number;
}

interface FilaCategoria {
  categoria: string;
  valores: ValorPorGrado[];
}

interface ResumenCategoria {
  fila: FilaCategoria;
  total: number;
  ancho: number;
}

@Component({
  selector: 'app-dashboard-personal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard-personal.component.html',
  styleUrls: ['./dashboard-personal.component.css']
})
export class DashboardPersonalComponent implements OnInit {

  private readonly API = `${environment.api.personalBaseUrl}/personal/estadisticas`;
  private readonly ORDEN_GRADOS = [
    'GR', 'MG', 'BG', 'CR', 'TC', 'MY', 'CT', 'TE', 'ST', 'SMC',
    'SM', 'SP', 'SV', 'SS', 'CP', 'CS', 'C3', 'SLP', 'SL18', 'SL12'
  ];

  private readonly PALETA = [
    '#3995ca', '#1f5978', '#5da7d6', '#0d4965',
    '#7ec8e3', '#105374', '#4fb3e8', '#2677a8',
    '#87cdee', '#0a3c58'
  ];

  cargando = true;
  error = '';
  grados: string[] = [];
  filas: FilaCategoria[] = [];
  gradoSeleccionado = '';
  categoriaSeleccionada = '';
  categoriaFiltro = '';
  buscarTexto = '';
  readonly skeletonItems = [1, 2, 3, 4];

  // Modal
  modalAbierto = false;
  filaModal: FilaCategoria | null = null;

  // Comentarios
  comentarios = new Map<string, string>();
  comentarioTexto = '';
  editandoComentario = false;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;
    this.error = '';
    this.http.get(this.API).subscribe({
      next: (data: unknown) => {
        this.procesarDatos(data as BackendPayload);
        this.cargando = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar las estadísticas del personal.';
        this.cargando = false;
      }
    });
  }

  private procesarDatos(payload: BackendPayload): void {
    const gradosBackend = Array.isArray(payload?.grados)
      ? payload.grados.map(g => this.normalizarGrado(g)).filter(Boolean)
      : [];
    this.grados = this.ordenarGrados(gradosBackend);

    const rows = Array.isArray(payload?.data) ? payload.data : [];

    this.filas = rows.map(row => {
      const categoria = row.categoria ?? 'Sin categoria';
      const mapaFila = new Map<string, number>();

      Object.entries(row).forEach(([key, value]) => {
        if (key === 'categoria') {
          return;
        }
        mapaFila.set(this.normalizarGrado(key), Number(value ?? 0));
      });

      const valoresBase = this.grados.map(grado => {
        const valor = mapaFila.get(grado) ?? 0;
        return { grado, valor };
      });

      const maximoFila = Math.max(...valoresBase.map(v => v.valor), 1);

      const valores: ValorPorGrado[] = valoresBase.map(v => ({
        grado: v.grado,
        valor: v.valor,
        ancho: Math.round((v.valor / maximoFila) * 100)
      }));

      return {
        categoria,
        valores
      };
    });

    this.categoriaSeleccionada = this.filas[0]?.categoria ?? '';
  }

  private normalizarGrado(grado: string): string {
    return String(grado ?? '').trim().toUpperCase();
  }

  private ordenarGrados(grados: string[]): string[] {
    const unicos = Array.from(new Set(grados));
    const posicion = new Map(this.ORDEN_GRADOS.map((grado, idx) => [grado, idx]));

    return unicos.sort((a, b) => {
      const idxA = posicion.get(a);
      const idxB = posicion.get(b);

      if (idxA !== undefined && idxB !== undefined) {
        return idxA - idxB;
      }
      if (idxA !== undefined) {
        return -1;
      }
      if (idxB !== undefined) {
        return 1;
      }
      return a.localeCompare(b);
    });
  }

  seleccionarGrado(grado: string): void {
    this.gradoSeleccionado = this.gradoSeleccionado === grado ? '' : grado;
  }

  seleccionarCategoria(categoria: string): void {
    this.categoriaSeleccionada = categoria;
  }

  limpiarFiltros(): void {
    this.gradoSeleccionado = '';
    this.categoriaFiltro = '';
    this.buscarTexto = '';
    this.categoriaSeleccionada = this.filas[0]?.categoria ?? '';
  }

  get filasFiltradas(): FilaCategoria[] {
    const texto = this.buscarTexto.trim().toUpperCase();
    return this.filas.filter((fila) => {
      const coincideCategoria = !this.categoriaFiltro || fila.categoria === this.categoriaFiltro;
      const coincideTexto = !texto || fila.categoria.toUpperCase().includes(texto);
      const coincideGrado = !this.gradoSeleccionado ||
        fila.valores.some((valor) => valor.grado === this.gradoSeleccionado && valor.valor > 0);
      return coincideCategoria && coincideTexto && coincideGrado;
    });
  }

  get categoriasCount(): number {
    return this.filasFiltradas.length;
  }

  get gradosCount(): number {
    return this.grados.length;
  }

  get filaActiva(): FilaCategoria | null {
    const filas = this.filasFiltradas;
    if (!filas.length) {
      return null;
    }
    return filas.find(f => f.categoria === this.categoriaSeleccionada) ?? filas[0];
  }

  get maxValorActual(): number {
    const fila = this.filaActiva;
    if (!fila) {
      return 0;
    }
    return Math.max(...fila.valores.map(v => v.valor), 0);
  }

  get categoriasDisponibles(): string[] {
    return this.filas.map((fila) => fila.categoria);
  }

  get resumenCategorias(): ResumenCategoria[] {
    const filas = this.filasFiltradas;
    const resumen = filas.map((fila) => ({ fila, total: this.totalFila(fila), ancho: 0 }));
    const maximo = Math.max(...resumen.map((item) => item.total), 1);
    return resumen
      .map((item) => ({ ...item, ancho: Math.round((item.total / maximo) * 100) }))
      .sort((a, b) => b.total - a.total);
  }

  get totalRegistrosDisponible(): number | null {
    // El endpoint entrega una matriz por categoría y grado, no un total único de personas.
    return null;
  }

  totalFila(fila: FilaCategoria): number {
    return fila.valores
      .filter((valor) => !this.gradoSeleccionado || valor.grado === this.gradoSeleccionado)
      .reduce((total, valor) => total + valor.valor, 0);
  }

  porcentaje(valor: number, total: number): number {
    return total > 0 ? Math.round((valor / total) * 1000) / 10 : 0;
  }

  getColor(idx: number): string {
    return this.PALETA[idx % this.PALETA.length];
  }

  esVisible(grado: string): boolean {
    return !this.gradoSeleccionado || this.gradoSeleccionado === grado;
  }

  trackByFila(_: number, item: FilaCategoria): string {
    return item.categoria;
  }

  trackByValor(_: number, item: ValorPorGrado): string {
    return item.grado;
  }

  abrirModal(fila: FilaCategoria): void {
    this.filaModal = fila;
    this.comentarioTexto = this.comentarios.get(fila.categoria) ?? '';
    this.editandoComentario = false;
    this.modalAbierto = true;
  }

  cerrarModal(): void {
    this.modalAbierto = false;
    this.filaModal = null;
    this.editandoComentario = false;
  }

  guardarComentario(): void {
    if (this.filaModal) {
      if (this.comentarioTexto.trim()) {
        this.comentarios.set(this.filaModal.categoria, this.comentarioTexto.trim());
      } else {
        this.comentarios.delete(this.filaModal.categoria);
      }
    }
    this.editandoComentario = false;
  }

  tieneComentario(categoria: string): boolean {
    return this.comentarios.has(categoria) && !!this.comentarios.get(categoria);
  }

  onComentarioInput(event: Event): void {
    this.comentarioTexto = (event.target as HTMLTextAreaElement).value;
  }

  descargarExcel(): void {
    const bom = '\uFEFF';
    const headers = ['N°', 'Categoria', ...this.grados, 'Comentario'];
    const filasCsv = this.filas.map((fila, idx) => {
      const valores = fila.valores.map(v => v.valor);
      const comentario = this.comentarios.get(fila.categoria) ?? '';
      return [
        idx + 1,
        `"${fila.categoria.replace(/"/g, '""')}"`,
        ...valores,
        `"${comentario.replace(/"/g, '""')}"`
      ].join(',');
    });
    const csv = bom + [headers.join(','), ...filasCsv].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personal-estadisticas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
