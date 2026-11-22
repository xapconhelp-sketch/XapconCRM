import IllustratedIcon, { type Illustration } from './IllustratedIcon';
import { useState } from 'react';
import xapconLogo from '../../../LogoXapcon-letra.png';
import { PanelLeftClose, PanelLeftOpen, Menu, X, ChevronDown } from 'lucide-react';
import { cn } from 'cn';
import { ViewType } from '../../types';
import { Button } from '../ui/button';
import { Separator } from '../ui/separator';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';

const sections = [
  { label: 'ESPACIO DE TRABAJO', items: [
    { type: ViewType.DASHBOARD, label: 'Dashboard', icon: 'home' as Illustration },
  ] },
  { label: 'EQUIPO Y RECURSOS', items: [
    { type: ViewType.TEAM, label: 'Equipo y cuadrillas', icon: 'team' as Illustration },
    { type: ViewType.INSURANCE_DIRECTORY, label: 'Aseguradoras', icon: 'insurance' as Illustration },
  ] },
];

const analyticsViews = [ViewType.ANALYTICS, ViewType.ANALYTICS_SPECIALIZED_INSURANCE];
const insuranceViews = [ViewType.INSURANCE_CLAIM, ViewType.PRODUCTION, ...analyticsViews];
const retailViews = [ViewType.CLAIMS, ViewType.RETAIL_CUSTOMER_PROFILE];

export default function ContractorNavigation({ currentView, onViewChange, collapsed, onToggleCollapse, company, companyLogo }: {
  currentView: ViewType; onViewChange: (view: ViewType) => void;
  collapsed: boolean; onToggleCollapse: () => void; company: string; companyLogo?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const isAnalyticsView = analyticsViews.includes(currentView);
  const [insuranceExpanded, setInsuranceExpanded] = useState(insuranceViews.includes(currentView));
  const [retailExpanded, setRetailExpanded] = useState(retailViews.includes(currentView));
  const [analyticsExpanded, setAnalyticsExpanded] = useState(isAnalyticsView);
  const navigate = (view: ViewType) => { onViewChange(view); setOpen(false); };

  const analyticsLink = (view: ViewType, label: string, compact: boolean) => <Button key={view} variant="ghost" title={compact ? label : undefined} aria-label={label}
    aria-current={currentView === view ? 'page' : undefined} onClick={() => navigate(view)}
    className={cn('contractor-nav-link', compact && 'contractor-nav-compact', !compact && 'ml-4 min-h-9 pl-8 text-xs')}>
    {!compact && <span className="w-4" />}{!compact && <span>{label}</span>}
  </Button>;

  const links = (compact: boolean) => <>
    <div className="flex flex-1 flex-col gap-7 overflow-y-auto px-3 py-6">
      {sections.map(section => <div key={section.label} className="flex flex-col gap-1">
        {!compact && <p className="px-3 pb-2 text-[10px] font-semibold tracking-widest text-muted-foreground">{section.label}</p>}
        {section.items.map(({ type, label, icon }) => <Button key={type} variant="ghost" title={compact ? label : undefined} aria-label={label}
          aria-current={currentView === type ? 'page' : undefined} onClick={() => navigate(type)}
          className={cn('contractor-nav-link', compact && 'contractor-nav-compact')}>
          <IllustratedIcon name={icon} />{!compact && <span>{label}</span>}
        </Button>)}

        {section.label === 'ESPACIO DE TRABAJO' && <div className="flex flex-col gap-1">
          <Button variant="ghost" title={compact ? 'Aseguranzas' : undefined} aria-label="Aseguranzas" aria-expanded={insuranceExpanded}
            aria-current={insuranceViews.includes(currentView) ? 'page' : undefined} onClick={() => compact ? navigate(ViewType.INSURANCE_CLAIM) : setInsuranceExpanded(value => !value)}
            className={cn('contractor-nav-link', compact && 'contractor-nav-compact')}>
            <IllustratedIcon name="insurance" />{!compact && <><span className="flex-1 text-left">Aseguranzas</span><ChevronDown className={cn('size-4 transition-transform', insuranceExpanded && 'rotate-180')} /></>}
          </Button>
          {!compact && insuranceExpanded && <div className="ml-6 flex flex-col gap-1 border-l border-slate-200 pl-2">
            <Button variant="ghost" aria-current={currentView === ViewType.INSURANCE_CLAIM ? 'page' : undefined} onClick={() => navigate(ViewType.INSURANCE_CLAIM)} className="contractor-nav-link min-h-9 pl-3 text-xs"><IllustratedIcon name="claim"/><span>Reclamos</span></Button>
            <Button variant="ghost" aria-current={currentView === ViewType.PRODUCTION ? 'page' : undefined} onClick={() => navigate(ViewType.PRODUCTION)} className="contractor-nav-link min-h-9 pl-3 text-xs"><IllustratedIcon name="production"/><span>Producción</span></Button>
            <Button variant="ghost" title={compact ? 'Estadística' : undefined} aria-label="Estadística" aria-expanded={analyticsExpanded}
              aria-current={isAnalyticsView ? 'page' : undefined} onClick={() => compact ? navigate(ViewType.ANALYTICS) : setAnalyticsExpanded(value => !value)}
              className="contractor-nav-link min-h-9 pl-3 text-xs">
              <IllustratedIcon name="activity"/><span className="flex-1 text-left">Estadística</span><ChevronDown className={cn('size-4 transition-transform', analyticsExpanded && 'rotate-180')} />
            </Button>
            {analyticsExpanded && <div className="ml-5 flex flex-col gap-1 border-l border-slate-200 pl-2">
              {analyticsLink(ViewType.ANALYTICS, 'General', compact)}
              {analyticsLink(ViewType.ANALYTICS_SPECIALIZED_INSURANCE, 'Especializada', compact)}
            </div>}
          </div>}

          <Button variant="ghost" title={compact ? 'Retail' : undefined} aria-label="Retail" aria-expanded={retailExpanded}
            aria-current={retailViews.includes(currentView) ? 'page' : undefined} onClick={() => compact ? navigate(ViewType.CLAIMS) : setRetailExpanded(value => !value)}
            className={cn('contractor-nav-link', compact && 'contractor-nav-compact')}>
            <IllustratedIcon name="estimate"/>{!compact && <><span className="flex-1 text-left">Retail</span><ChevronDown className={cn('size-4 transition-transform', retailExpanded && 'rotate-180')}/></>}
          </Button>
          {!compact && retailExpanded && <div className="ml-6 flex flex-col gap-1 border-l border-slate-200 pl-2">
            <Button variant="ghost" aria-current={currentView === ViewType.CLAIMS ? 'page' : undefined} onClick={() => navigate(ViewType.CLAIMS)} className="contractor-nav-link min-h-9 pl-3 text-xs"><IllustratedIcon name="estimate"/><span>Estimado</span></Button>
            <Button variant="ghost" aria-current={currentView === ViewType.RETAIL_CUSTOMER_PROFILE ? 'page' : undefined} onClick={() => navigate(ViewType.RETAIL_CUSTOMER_PROFILE)} className="contractor-nav-link min-h-9 pl-3 text-xs"><IllustratedIcon name="team"/><span>Perfil Cliente</span></Button>
          </div>}
        </div>}
      </div>)}
    </div>
    <div className="flex flex-col gap-2 p-3">
      <Separator />
      <div className={cn('contractor-company-logo', compact && 'is-compact')}>
        {companyLogo && failedLogo !== companyLogo
          ? <img src={companyLogo} alt={`Logo de ${company}`} onError={() => setFailedLogo(companyLogo)} />
          : <span className="contractor-company-logo-fallback" title={company}>{compact ? company.slice(0, 2).toUpperCase() : company}</span>}
      </div>
    </div>
  </>;

  const brand = <img src={xapconLogo} alt="Xapcon Group — Back Office Partner" className="contractor-official-logo" />;
  return <>
    <nav aria-label="Navegación principal" data-collapsed={collapsed} className="contractor-navigation no-print hidden md:flex">
      <div className="contractor-navigation-brand">{!collapsed && brand}<Button variant="ghost" size="icon-sm" aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'} onClick={onToggleCollapse}>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</Button></div>
      {links(collapsed)}
    </nav>
    <header className="contractor-mobile-header no-print flex md:hidden">{brand}<Button variant="ghost" size="icon" aria-label="Abrir menú" onClick={() => setOpen(true)}><Menu /></Button></header>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent showCloseButton={false} className="no-print contractor-app contractor-mobile-menu" aria-describedby={undefined}>
      <DialogTitle className="sr-only">Navegación</DialogTitle><div className="contractor-navigation-brand">{brand}<Button variant="ghost" size="icon" aria-label="Cerrar menú" onClick={() => setOpen(false)}><X /></Button></div>{links(false)}
    </DialogContent></Dialog>
  </>;
}
