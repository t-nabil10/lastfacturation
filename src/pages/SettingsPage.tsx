import { CompanyCard } from '../components/documents/CompanyCard';
import {
  Building2,
  Coins,
  Globe2,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useSettings } from '../app/providers/SettingsProvider';
import { useToast } from '../app/providers/ToastProvider';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader } from '../components/ui/primitives';
import type { CompanyProfile, CurrencySettings, GeneralPreferences } from '../types';
import { formatCurrency } from '../utils/format';

type SettingsTab = 'company' | 'general' | 'currency' | 'language';

const LEGAL_FORMS = [
  'Auto-entrepreneur',
  'SARL',
  'SARL AU',
  'SA',
  'SNC',
  'Personne physique',
  'Autre',
];

const MOROCCAN_CITIES = [
  'Casablanca',
  'Rabat',
  'Marrakech',
  'Tanger',
  'Fès',
  'Agadir',
  'Meknès',
  'Oujda',
  'Kénitra',
  'Tétouan',
  'Salé',
  'El Jadida',
];

export function SettingsPage() {
  const { settings, updateCompany, updatePreferences, updateCurrency, resetSettings } =
    useSettings();
  const { notify } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>('company');
  const [companyDraft, setCompanyDraft] = useState<CompanyProfile>(settings.company);
  const [preferencesDraft, setPreferencesDraft] = useState<GeneralPreferences>(
    settings.preferences
  );
  const [currencyDraft, setCurrencyDraft] = useState<CurrencySettings>(settings.currency);

  function handleSaveCompany(event: FormEvent) {
    event.preventDefault();
    updateCompany(companyDraft);
    notify('Profil de l’entreprise enregistré localement.', 'success');
  }

  function handleSavePreferences() {
    updatePreferences(preferencesDraft);
    notify('Préférences générales mises à jour.', 'success');
  }

  function handleSaveCurrency() {
    updateCurrency(currencyDraft);
    notify('Format de devise (DH) enregistré.', 'success');
  }

  function handleReset() {
    resetSettings();
    setCompanyDraft({
      companyName: '',
      legalForm: 'Auto-entrepreneur',
      ice: '',
      identifiantFiscal: '',
      rc: '',
      patente: '',
      address: '',
      city: 'Casablanca',
      phone: '',
      email: '',
      website: '',
    });
    setPreferencesDraft({
      dateFormat: 'DD/MM/YYYY',
      numberFormat: 'fr-MA',
      compactSidebarDefault: false,
      showDemoBanner: true,
      localBackupReminder: true,
    });
    setCurrencyDraft({
      code: 'MAD',
      symbol: 'DH',
      label: 'Dirham marocain (DH)',
      position: 'suffix',
      decimals: 2,
    });
    notify('Paramètres locaux réinitialisés.', 'info');
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        title="Paramètres"
        subtitle="Configurez votre profil d’entreprise, vos préférences et le format de devise marocain."
        actions={
          <Button variant="secondary" size="sm" onClick={handleReset}>
            <RotateCcw size={14} />
            Réinitialiser
          </Button>
        }
      />
      <CompanyCard />

      <div className="fp-banner" role="note">
        <div className="fp-banner-left">
          <ShieldCheck size={18} className="fp-banner-icon" aria-hidden="true" />
          <span>
            Ces paramètres sont sauvegardés <strong>uniquement sur votre appareil</strong>{' '}
            (stockage local du navigateur) afin de préserver la confidentialité de vos informations.
          </span>
        </div>
        <Badge tone="teal">Local-first</Badge>
      </div>

      {/* Tabs */}
      <div className="fp-tabs" role="tablist" aria-label="Sections des paramètres">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'company'}
          className={`fp-tab${activeTab === 'company' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('company')}
        >
          <Building2 size={16} />
          Profil entreprise
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'general'}
          className={`fp-tab${activeTab === 'general' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          <SlidersHorizontal size={16} />
          Préférences générales
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'currency'}
          className={`fp-tab${activeTab === 'currency' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('currency')}
        >
          <Coins size={16} />
          Devise
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'language'}
          className={`fp-tab${activeTab === 'language' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('language')}
        >
          <Globe2 size={16} />
          Langue
        </button>
      </div>

      {/* Tab: Company Profile */}
      {activeTab === 'company' && (
        <Card>
          <CardHeader
            title="Profil de l’entreprise"
            description="Informations légales et coordonnées utilisées dans les futurs documents (factures, devis, bons de livraison)."
          />
          <CardBody>
            <form onSubmit={handleSaveCompany} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="fp-form-grid">
                <div className="fp-field">
                  <label htmlFor="company-name" className="fp-label">
                    Raison sociale / Nom commercial
                  </label>
                  <input
                    id="company-name"
                    type="text"
                    className="fp-input"
                    placeholder="Ex. Atelier Atlas Services"
                    value={companyDraft.companyName}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, companyName: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="legal-form" className="fp-label">
                    Forme juridique
                  </label>
                  <select
                    id="legal-form"
                    className="fp-select"
                    value={companyDraft.legalForm}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, legalForm: e.target.value })
                    }
                  >
                    {LEGAL_FORMS.map((form) => (
                      <option key={form} value={form}>
                        {form}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fp-field">
                  <label htmlFor="company-ice" className="fp-label">
                    ICE (Identifiant Commun de l’Entreprise)
                  </label>
                  <input
                    id="company-ice"
                    type="text"
                    inputMode="numeric"
                    maxLength={15}
                    className="fp-input tabular-nums"
                    placeholder="15 chiffres"
                    value={companyDraft.ice}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, ice: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="company-if" className="fp-label">
                    IF (Identifiant Fiscal)
                  </label>
                  <input
                    id="company-if"
                    type="text"
                    className="fp-input tabular-nums"
                    placeholder="Numéro IF"
                    value={companyDraft.identifiantFiscal}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, identifiantFiscal: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="company-rc" className="fp-label">
                    RC (Registre de Commerce)
                  </label>
                  <input
                    id="company-rc"
                    type="text"
                    className="fp-input tabular-nums"
                    placeholder="Numéro RC"
                    value={companyDraft.rc}
                    onChange={(e) => setCompanyDraft({ ...companyDraft, rc: e.target.value })}
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="company-patente" className="fp-label">
                    Taxe professionnelle (Patente)
                  </label>
                  <input
                    id="company-patente"
                    type="text"
                    className="fp-input tabular-nums"
                    placeholder="Numéro de patente"
                    value={companyDraft.patente}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, patente: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field is-full">
                  <label htmlFor="company-address" className="fp-label">
                    Adresse professionnelle
                  </label>
                  <textarea
                    id="company-address"
                    className="fp-textarea"
                    placeholder="Boulevard, quartier, numéro de bureau…"
                    value={companyDraft.address}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, address: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="company-city" className="fp-label">
                    Ville
                  </label>
                  <select
                    id="company-city"
                    className="fp-select"
                    value={companyDraft.city}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, city: e.target.value })
                    }
                  >
                    {MOROCCAN_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fp-field">
                  <label htmlFor="company-phone" className="fp-label">
                    Téléphone
                  </label>
                  <input
                    id="company-phone"
                    type="tel"
                    className="fp-input tabular-nums"
                    placeholder="+212 6 00 00 00 00"
                    value={companyDraft.phone}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, phone: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="company-email" className="fp-label">
                    Email de contact
                  </label>
                  <input
                    id="company-email"
                    type="email"
                    className="fp-input"
                    placeholder="contact@entreprise.ma"
                    value={companyDraft.email}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, email: e.target.value })
                    }
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="company-website" className="fp-label">
                    Site web
                  </label>
                  <input
                    id="company-website"
                    type="url"
                    className="fp-input"
                    placeholder="https://entreprise.ma"
                    value={companyDraft.website}
                    onChange={(e) =>
                      setCompanyDraft({ ...companyDraft, website: e.target.value })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button type="submit" variant="primary">
                  <Save size={15} />
                  Enregistrer le profil
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {/* Tab: General Preferences */}
      {activeTab === 'general' && (
        <Card>
          <CardHeader
            title="Préférences générales"
            description="Ajustez les formats d’affichage et le comportement de l’interface."
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="fp-form-grid">
                <div className="fp-field">
                  <label htmlFor="pref-date-format" className="fp-label">
                    Format de date
                  </label>
                  <select
                    id="pref-date-format"
                    className="fp-select"
                    value={preferencesDraft.dateFormat}
                    onChange={(e) =>
                      setPreferencesDraft({
                        ...preferencesDraft,
                        dateFormat: e.target.value as GeneralPreferences['dateFormat'],
                      })
                    }
                  >
                    <option value="DD/MM/YYYY">JJ/MM/AAAA (ex. 31/12/2026)</option>
                    <option value="YYYY-MM-DD">AAAA-MM-JJ (ex. 2026-12-31)</option>
                  </select>
                </div>

                <div className="fp-field">
                  <label htmlFor="pref-num-format" className="fp-label">
                    Format des nombres
                  </label>
                  <select
                    id="pref-num-format"
                    className="fp-select"
                    value={preferencesDraft.numberFormat}
                    onChange={(e) =>
                      setPreferencesDraft({
                        ...preferencesDraft,
                        numberFormat: e.target.value as GeneralPreferences['numberFormat'],
                      })
                    }
                  >
                    <option value="fr-MA">Français / Maroc (12 500,00)</option>
                    <option value="space-dot">Point décimal (12 500.00)</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="fp-switch-row">
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                      Afficher le bandeau « Données de démonstration »
                    </p>
                    <p className="fp-hint">
                      Recommandé durant la Phase 1 pour distinguer clairement les exemples des données réelles.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferencesDraft.showDemoBanner}
                    className={`fp-toggle${preferencesDraft.showDemoBanner ? ' is-checked' : ''}`}
                    onClick={() =>
                      setPreferencesDraft({
                        ...preferencesDraft,
                        showDemoBanner: !preferencesDraft.showDemoBanner,
                      })
                    }
                  >
                    <span className="fp-toggle-thumb" />
                  </button>
                </div>

                <div className="fp-switch-row">
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                      Menu latéral réduit par défaut
                    </p>
                    <p className="fp-hint">
                      Optimise l’espace horizontal sur les écrans d’ordinateurs portables.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferencesDraft.compactSidebarDefault}
                    className={`fp-toggle${
                      preferencesDraft.compactSidebarDefault ? ' is-checked' : ''
                    }`}
                    onClick={() =>
                      setPreferencesDraft({
                        ...preferencesDraft,
                        compactSidebarDefault: !preferencesDraft.compactSidebarDefault,
                      })
                    }
                  >
                    <span className="fp-toggle-thumb" />
                  </button>
                </div>

                <div className="fp-switch-row">
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                      Rappels de sauvegarde locale (futurs modules)
                    </p>
                    <p className="fp-hint">
                      Prépare le rappel d’export local dès l’activation des données métiers.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferencesDraft.localBackupReminder}
                    className={`fp-toggle${
                      preferencesDraft.localBackupReminder ? ' is-checked' : ''
                    }`}
                    onClick={() =>
                      setPreferencesDraft({
                        ...preferencesDraft,
                        localBackupReminder: !preferencesDraft.localBackupReminder,
                      })
                    }
                  >
                    <span className="fp-toggle-thumb" />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="primary" onClick={handleSavePreferences}>
                  <Save size={15} />
                  Enregistrer les préférences
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Tab: Currency Settings */}
      {activeTab === 'currency' && (
        <Card>
          <CardHeader
            title="Paramètres de devise"
            description="FacturationPro est configuré nativement pour le Dirham marocain (DH)."
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <div className="fp-form-grid">
                <div className="fp-field">
                  <label htmlFor="currency-label" className="fp-label">
                    Devise principale
                  </label>
                  <input
                    id="currency-label"
                    type="text"
                    className="fp-input"
                    value="MAD — Dirham marocain (DH)"
                    disabled
                  />
                </div>

                <div className="fp-field">
                  <label htmlFor="currency-decimals" className="fp-label">
                    Décimales affichées
                  </label>
                  <select
                    id="currency-decimals"
                    className="fp-select"
                    value={currencyDraft.decimals}
                    onChange={(e) =>
                      setCurrencyDraft({
                        ...currencyDraft,
                        decimals: Number(e.target.value) as 2 | 0,
                      })
                    }
                  >
                    <option value={2}>2 décimales (ex. 12 500,00 DH)</option>
                    <option value={0}>Aucune décimale (ex. 12 500 DH)</option>
                  </select>
                </div>

                <div className="fp-field">
                  <label htmlFor="currency-position" className="fp-label">
                    Position du symbole
                  </label>
                  <select
                    id="currency-position"
                    className="fp-select"
                    value={currencyDraft.position}
                    onChange={(e) =>
                      setCurrencyDraft({
                        ...currencyDraft,
                        position: e.target.value as CurrencySettings['position'],
                      })
                    }
                  >
                    <option value="suffix">Après le montant (recommandé : 1 250,00 DH)</option>
                    <option value="prefix">Avant le montant (DH 1 250,00)</option>
                  </select>
                </div>

                <div className="fp-field">
                  <span className="fp-label">Aperçu en direct</span>
                  <div
                    className="fp-input tabular-nums"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      fontWeight: 700,
                      color: 'var(--color-navy-900)',
                      background: 'var(--color-teal-50)',
                      borderColor: 'var(--color-teal-100)',
                    }}
                  >
                    {formatCurrency(18465.5, currencyDraft, preferencesDraft.numberFormat)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="primary" onClick={handleSaveCurrency}>
                  <Save size={15} />
                  Enregistrer le format
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Tab: Language Placeholder */}
      {activeTab === 'language' && (
        <Card>
          <CardHeader
            title="Langue de l’interface"
            description="Le français est la langue principale de la Phase 1. La prise en charge multilingue est prévue ultérieurement."
          />
          <CardBody>
            <div className="fp-option-cards">
              <div className="fp-option-card is-active">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 'var(--text-base)', color: 'var(--color-navy-900)' }}>
                    Français (FR)
                  </strong>
                  <Badge tone="teal">Actif</Badge>
                </div>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                  Langue principale de FacturationPro et des libellés commerciaux marocains.
                </span>
              </div>

              <div className="fp-option-card is-disabled" aria-disabled="true">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)' }}>
                    Arabe (العربية)
                  </strong>
                  <Badge tone="neutral">À venir</Badge>
                </div>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                  Prise en charge RTL planifiée dans une future phase de développement.
                </span>
              </div>

              <div className="fp-option-card is-disabled" aria-disabled="true">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)' }}>
                    English (EN)
                  </strong>
                  <Badge tone="neutral">À venir</Badge>
                </div>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                  Traduction optionnelle prévue pour les structures internationales.
                </span>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
