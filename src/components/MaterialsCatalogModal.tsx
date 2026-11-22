import { RoleModal } from "./contractor/DesignSystem";
import { RoleInput } from "./contractor/DesignSystem";
import { useState } from "react";
import { MaterialItem } from "../types";
import globalMaterials from "../data/materials.json";
import { 
  Search, 
  FileSpreadsheet, 
  X
} from "lucide-react";

interface MaterialsCatalogModalProps {
  onClose: () => void;
  materials?: MaterialItem[];
  tradeLabel?: string;
  onSelect?: (item: MaterialItem) => void;
}

export default function MaterialsCatalogModal({
  onClose, materials = globalMaterials as MaterialItem[], tradeLabel, onSelect,
}: MaterialsCatalogModalProps) {
  const [searchTerm, setSearchTerm] = useState("");

  // Filter materials based on search term
  const filteredMaterials = materials.filter(m => 
    m.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (m.originalDescription && m.originalDescription.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <RoleModal title={"Catálogo de materiales"} onClose={onClose} busy={false} wide={true} outerProps={{"className": "fixed inset-0 z-50 flex items-center justify-center bg-[#102A46]/60 backdrop-blur-sm p-4 animate-fade-in select-none"}} contentProps={{"className": "bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden animate-slide-up flex flex-col h-[80vh]"}}>
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E6ECF1] flex items-center justify-between bg-[#f8fafc] shrink-0">
          <div>
            <h2 className="text-sm font-bold text-[#102A46] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#664A14]" />
              {tradeLabel ? `Catálogo de ${tradeLabel}` : "Precios de referencia de materiales y mano de obra"}
            </h2>
            {onSelect && <p className="mt-0.5 text-xs text-slate-600">Selecciona una partida para completar sus datos en la cotización.</p>}
          </div>
          <button 
            onClick={onClose} 
            className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-4">
          
          {/* Stats and Search Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div>
              <span className="px-2.5 py-1 bg-gray-100 text-gray-700 text-[10px] font-bold rounded-lg border border-gray-200 uppercase tracking-wider">
                Total: {materials.length} Conceptos
              </span>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:max-w-xs">
              <RoleInput
                type="text"
                placeholder="Buscar material o trabajo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-[#F4F6F8] border border-[#DCE4EB]/50 rounded-xl text-xs text-[#102A46] placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8C6A22] focus:border-[#8C6A22] shadow-sm transition-all"
              />
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Materials Table Viewer */}
          <div className="flex-1 min-h-[250px] border border-[#DCE4EB]/30 rounded-xl overflow-hidden flex flex-col">
            <div className="overflow-x-auto overflow-y-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider font-sans shrink-0 sticky top-0 z-10">
                    <th className="py-2.5 px-4 rounded-tl-lg">Descripción del Concepto</th>
                    <th className="py-2.5 px-4 text-center">Categoría</th>
                    <th className="py-2.5 px-4 text-center">Unidad</th>
                    <th className="py-2.5 px-4 text-right rounded-tr-lg">Precio Unitario</th>
                    {onSelect && <th scope="col" className="px-4 py-2.5"><span className="sr-only">Seleccionar partida</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6ECF1] text-xs">
                  {filteredMaterials.length > 0 ? (
                    filteredMaterials.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#191c1e]" title={item.description}>
                          {item.description}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            item.category === "material" 
                              ? "bg-sky-50 text-sky-700 border border-sky-100" 
                              : item.category === "labor"
                                ? "bg-amber-50 text-amber-700 border border-amber-100"
                                : "bg-purple-50 text-purple-700 border border-purple-100"
                          }`}>
                            {item.category === "material" ? "Material" : item.category === "labor" ? "Trabajo" : "Tasa"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-gray-500">
                          {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#102A46]">
                          ${item.unitPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        {onSelect && <td className="px-4 py-3 text-right">
                          <button type="button" aria-label={`Usar ${item.description}`} onClick={() => onSelect(item)}
                            className="rounded-md border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-100">Usar</button>
                        </td>}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={onSelect ? 5 : 4} className="py-12 text-center text-gray-400 font-medium">
                        No se encontraron materiales que coincidan con la búsqueda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

      </RoleModal>
  );
}
