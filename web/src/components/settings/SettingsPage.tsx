import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Database, Download, HeartHandshake, PlugZap, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react';
import type { CoupleSettings } from '@shared/types';
import {
  getApiConnection,
  saveApiConnection,
  supportsConnectionSettings,
  testApiConnection,
  type ApiConnection,
  type BackendInfo,
} from '../../api';
import type { FinanceActions } from '../../hooks/useFinanceStore';
import { Panel } from '../ui/Panel';
import { Badge, Button } from '../ui/primitives';
import { Field, TextInput } from '../modal/fields';

interface SettingsPageProps {
  settings: CoupleSettings;
  actions: FinanceActions;
  notify: (message: string, tone?: 'success' | 'info' | 'error') => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onLoadSample: () => void;
  onClear: () => void;
  onReconnected: () => void;
}

const TABLE_LABEL: Record<string, string> = {
  incomes: 'Receitas',
  transactions: 'Lançamentos',
  fixed_expenses: 'Contas fixas',
  fixed_payments: 'Pagamentos de contas',
  cards: 'Cartões',
  card_expenses: 'Compras no cartão',
  benefit_wallets: 'Carteiras VA/VR',
  benefit_transactions: 'Lançamentos VA/VR',
  monthly_settlements: 'Acertos registrados',
  card_installments: 'Parcelas geradas',
  payslips: 'Holerites',
  payslip_items: 'Rubricas de holerite',
};

export function SettingsPage({ settings, actions, notify, onExport, onImport, onLoadSample, onClear, onReconnected }: SettingsPageProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <CoupleSection settings={settings} actions={actions} notify={notify} />
      <ConnectionSection actions={actions} notify={notify} onReconnected={onReconnected} />
      <DataSection onExport={onExport} onImport={onImport} onLoadSample={onLoadSample} onClear={onClear} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CoupleSection({ settings, actions, notify }: Pick<SettingsPageProps, 'settings' | 'actions' | 'notify'>) {
  const [userName, setUserName] = useState(settings.userName);
  const [spouseName, setSpouseName] = useState(settings.spouseName);
  const [share, setShare] = useState(settings.userSharePercent);
  const [datingDay, setDatingDay] = useState(String(settings.datingDay));
  const [weddingDay, setWeddingDay] = useState(String(settings.weddingDay));
  const [weddingMonth, setWeddingMonth] = useState(String(settings.weddingMonth));
  const [weddingYear, setWeddingYear] = useState(settings.weddingYear ? String(settings.weddingYear) : '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUserName(settings.userName);
    setSpouseName(settings.spouseName);
    setShare(settings.userSharePercent);
    setDatingDay(String(settings.datingDay));
    setWeddingDay(String(settings.weddingDay));
    setWeddingMonth(String(settings.weddingMonth));
    setWeddingYear(settings.weddingYear ? String(settings.weddingYear) : '');
  }, [settings]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !spouseName.trim()) return notify('Informe os dois nomes', 'error');
    const day = (v: string) => Math.min(31, Math.max(1, Number(v) || 1));
    setSaving(true);
    try {
      await actions.saveSettings({
        userName: userName.trim(),
        spouseName: spouseName.trim(),
        userSharePercent: share,
        datingDay: day(datingDay),
        weddingDay: day(weddingDay),
        weddingMonth: Math.min(12, Math.max(1, Number(weddingMonth) || 7)),
        weddingYear: weddingYear ? Number(weddingYear) : null,
      });
      notify('Configurações do casal salvas');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Erro ao salvar', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Casal" subtitle="Nomes e divisão do Saldo Livre no acerto" icon={HeartHandshake}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Você">
            <TextInput value={userName} onChange={(e) => setUserName(e.target.value)} maxLength={40} />
          </Field>
          <Field label="Esposa">
            <TextInput value={spouseName} onChange={(e) => setSpouseName(e.target.value)} maxLength={40} />
          </Field>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-400">Divisão do Saldo Livre do casal</span>
            <span className="font-mono text-slate-300">
              {userName || 'Kassia'} {share}% · {spouseName || 'Micaela'} {100 - share}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={share}
            onChange={(e) => setShare(Number(e.target.value))}
            className="w-full accent-emerald-500"
            aria-label="Percentual do Saldo Livre para você"
          />
          <p className="text-xs text-slate-500">
            {share === 50 ? 'Divisão por dois (padrão).' : 'Divisão proporcional — útil quando as rendas são muito diferentes.'} Vale para o
            cálculo do Pix de acerto.
          </p>
        </div>
        <div className="space-y-2 border-t border-slate-800/70 pt-4">
          <span className="text-xs font-medium text-slate-400">Datas do casal (o Oliver comemora)</span>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Namoro: todo dia">
              <TextInput type="number" min={1} max={31} value={datingDay} onChange={(e) => setDatingDay(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Casamento: todo dia">
              <TextInput type="number" min={1} max={31} value={weddingDay} onChange={(e) => setWeddingDay(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Mês do casamento">
              <TextInput type="number" min={1} max={12} value={weddingMonth} onChange={(e) => setWeddingMonth(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Ano" hint="opcional">
              <TextInput type="number" min={1950} max={2100} value={weddingYear} onChange={(e) => setWeddingYear(e.target.value)} className="font-mono" />
            </Field>
          </div>
          <p className="text-xs text-slate-500">
            Em meses sem o dia (ex.: 29 em fevereiro), a comemoração acontece no último dia do mês. No dia e mês do casamento o Oliver faz o
            destaque anual.
          </p>
        </div>
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </Button>
      </form>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

function ConnectionSection({ actions, notify, onReconnected }: Pick<SettingsPageProps, 'actions' | 'notify' | 'onReconnected'>) {
  const [info, setInfo] = useState<BackendInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conn, setConn] = useState<ApiConnection>(getApiConnection);
  const [testing, setTesting] = useState(false);

  const refresh = async () => {
    try {
      setInfo(await actions.info());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao consultar o servidor');
    }
  };

  useEffect(() => {
    void refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const test = async (save: boolean) => {
    setTesting(true);
    try {
      const result = await testApiConnection(conn);
      setInfo(result);
      setError(null);
      if (save) {
        saveApiConnection(conn);
        notify('Conexão salva');
        onReconnected();
      } else notify('Conexão OK');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na conexão');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Panel
      title={supportsConnectionSettings ? 'API e banco de dados' : 'Banco de dados'}
      subtitle={info?.label ?? 'Onde seus dados ficam guardados'}
      icon={Database}
      action={
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => void refresh()}>
          Atualizar
        </Button>
      }
    >
      <div className="space-y-4">
        {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
        {info && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
            {info.details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="text-slate-500">{d.label}</dt>
                <dd className="break-all font-mono text-slate-300">{d.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {info?.counts && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(info.counts)
              .filter(([k]) => TABLE_LABEL[k])
              .map(([k, n]) => (
                <Badge key={k}>
                  {TABLE_LABEL[k]} <span className="font-mono text-slate-200">{n}</span>
                </Badge>
              ))}
          </div>
        )}

        {supportsConnectionSettings && (
          <div className="space-y-3 border-t border-slate-800/70 pt-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <PlugZap size={13} /> Conexão (para a API em outro endereço, ex.: na nuvem)
            </p>
            <Field label="Endereço da API" hint="vazio = mesmo endereço do site">
              <TextInput placeholder="https://fintrack.seudominio.com" value={conn.url} onChange={(e) => setConn({ ...conn, url: e.target.value.trim() })} />
            </Field>
            <Field label="Token" hint="API_TOKEN do servidor, se configurado">
              <TextInput type="password" autoComplete="off" value={conn.token} onChange={(e) => setConn({ ...conn, token: e.target.value })} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={testing} onClick={() => void test(false)}>
                Testar
              </Button>
              <Button size="sm" variant="primary" disabled={testing} onClick={() => void test(true)}>
                Salvar e reconectar
              </Button>
            </div>
            <p className="text-[11px] text-slate-500">Endereço e token ficam salvos só neste navegador.</p>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

function DataSection({ onExport, onImport, onLoadSample, onClear }: Pick<SettingsPageProps, 'onExport' | 'onImport' | 'onLoadSample' | 'onClear'>) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <Panel title="Backup e dados" subtitle="Exportar, importar, exemplo e limpeza" icon={Download} className="lg:col-span-2">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ActionCard icon={Download} title="Exportar backup" description="JSON com tudo (também copiado para a área de transferência)." onClick={onExport} />
        <ActionCard icon={Upload} title="Importar backup" description="Substitui os dados atuais por um JSON exportado." onClick={() => fileRef.current?.click()} />
        <ActionCard icon={Sparkles} title="Carregar exemplo" description="Dados fictícios de um casal para explorar o app." onClick={onLoadSample} />
        <ActionCard icon={Trash2} title="Apagar tudo" description="Remove todos os registros do banco." onClick={onClear} danger />
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = '';
        }}
      />
    </Panel>
  );
}

function ActionCard({
  icon: Icon,
  title,
  description,
  onClick,
  danger,
}: {
  icon: typeof Download;
  title: string;
  description: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-colors ${
        danger ? 'border-rose-500/25 hover:bg-rose-500/5' : 'border-slate-800 hover:border-slate-700 hover:bg-slate-800/30'
      }`}
    >
      <Icon size={16} className={danger ? 'text-rose-400' : 'text-slate-300'} />
      <span className={`text-sm font-medium ${danger ? 'text-rose-200' : 'text-slate-100'}`}>{title}</span>
      <span className="text-xs text-slate-500">{description}</span>
    </button>
  );
}
