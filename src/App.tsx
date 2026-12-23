import { BrowserRouter, Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom'
import { AccountingProvider } from './accounting/AccountingContext'
import { AuthProvider } from './auth/AuthContext'
import { OrgProvider } from './auth/OrgContext'
import { AuthGate } from './components/auth/AuthGate'
import { EntitlementProvider } from './entitlements'
import { AppLayout } from './layout/AppLayout'
import { PublicShell } from './layout/PublicShell'
import { DataBackendProvider } from './persistence/DataBackendContext'
import {
  AbschlussPage,
  AccountLedgerPage,
  BalanceSheetPage,
  BerichteLayout,
  BerichteOverviewPage,
  IncomeStatementPage,
  OpenItemsPage,
  TrialBalancePage,
} from './pages/BerichtePage'
import {
  BuchhaltungLayout,
  BuchhaltungOverviewPage,
  ChartOfAccountsPage,
  NewEntryPage,
} from './pages/BuchhaltungPage'
import { DashboardPage } from './pages/DashboardPage'
import {
  EinkaufLayout,
  EinkaufOverviewPage,
  GoodsReceiptsPage,
  NewOrderPage,
  NewVendorInvoicePage,
  OrderDetailPage,
  OrdersPage,
  PurchaseProductsPage,
  SuppliersPage,
  VendorInvoiceDetailPage,
  VendorInvoicesPage,
  VendorPaymentsPage,
} from './pages/EinkaufPage'
import { EmpfehlungPage } from './pages/EmpfehlungPage'
import { EinstellungenPage } from './pages/EinstellungenPage'
import { FeedbackPage } from './pages/FeedbackPage'
import { SchuleAdminPage } from './pages/SchuleAdminPage'
import { SchulePage } from './pages/SchulePage'
import { FortschrittPage } from './pages/FortschrittPage'
import { PlaenePage } from './pages/PlaenePage'
import { TestgruppenPage } from './pages/TestgruppenPage'
import { ReferralCapture } from './referral/ReferralCapture'
import { JournalPage } from './pages/JournalPage'
import { KontenPage } from './pages/KontenPage'
import {
  LernenOverviewPage,
  LernenTopicPage,
  LernenUnitPage,
} from './pages/LernenPage'
import {
  UebenLayout,
  UebenOverviewPage,
  UebenBuchungssaetzePage,
  UebenAbschlussPage,
  UebenAbschlussTaskPage,
  UebenKennzahlenPage,
  UebenKennzahlenTaskPage,
  UebenKlrPage,
  UebenInvestitionFinanzierungPage,
  UebenBeschaffungMarketingPage,
  UebenAbiturPage,
  UebenThemaVorschlagenPage,
  UebenThemeOverviewPage,
  UebenCatalogTaskPage,
  UebenTaskPage,
} from './pages/UebenPage'
import { UltraGeneratorPage } from './components/ultra/UltraGeneratorPage'
import {
  CustomersPage,
  InvoiceDetailPage,
  NewInvoicePage,
  ProductsPage,
  VerkaufLayout,
  VerkaufOverviewPage,
} from './pages/VerkaufPage'

function LernmodusTaskRedirect() {
  const { taskId } = useParams()
  return <Navigate to={`/ueben/aufgaben/${taskId ?? ''}`} replace />
}

function AuthenticatedApp() {
  return (
    <AuthGate>
      <AccountingProvider>
        <Outlet />
      </AccountingProvider>
    </AuthGate>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OrgProvider>
          <EntitlementProvider>
            <DataBackendProvider>
              <ReferralCapture />
              <Routes>
                {/* Public — reachable logged-in and logged-out */}
                <Route element={<PublicShell />}>
                  <Route path="feedback" element={<FeedbackPage />} />
                </Route>

                <Route element={<AuthenticatedApp />}>
                  <Route element={<AppLayout />}>
                    <Route index element={<DashboardPage />} />
                    <Route path="lernen" element={<LernenOverviewPage />} />
                    <Route path="lernen/:topicId" element={<LernenTopicPage />} />
                    <Route
                      path="lernen/:topicId/:unitId"
                      element={<LernenUnitPage />}
                    />
                    <Route path="ueben" element={<UebenLayout />}>
                      <Route index element={<UebenOverviewPage />} />
                      <Route path="buchungssaetze" element={<UebenBuchungssaetzePage />} />
                      <Route path="abschluss" element={<UebenAbschlussPage />} />
                      <Route path="abschluss/:taskId" element={<UebenAbschlussTaskPage />} />
                      <Route path="kennzahlen" element={<UebenKennzahlenPage />} />
                      <Route path="kennzahlen/:taskId" element={<UebenKennzahlenTaskPage />} />
                      <Route path="klr" element={<UebenKlrPage />} />
                      <Route
                        path="investition-finanzierung"
                        element={<UebenInvestitionFinanzierungPage />}
                      />
                      <Route
                        path="beschaffung-marketing"
                        element={<UebenBeschaffungMarketingPage />}
                      />
                      <Route path="abitur" element={<UebenAbiturPage />} />
                      <Route
                        path="thema-vorschlagen"
                        element={<UebenThemaVorschlagenPage />}
                      />
                      <Route path="generator" element={<UltraGeneratorPage />} />
                      <Route path="themen/:themeId" element={<UebenThemeOverviewPage />} />
                      <Route
                        path="themen/:themeId/:taskId"
                        element={<UebenCatalogTaskPage />}
                      />
                      <Route path="aufgaben/:taskId" element={<UebenTaskPage />} />
                    </Route>
                    <Route path="konten" element={<KontenPage />} />
                    <Route path="journal" element={<JournalPage />} />
                    <Route path="fortschritt" element={<FortschrittPage />} />
                    <Route path="plaene" element={<PlaenePage />} />
                    <Route path="testgruppen" element={<TestgruppenPage />} />
                    <Route path="empfehlung" element={<EmpfehlungPage />} />
                    <Route path="schule" element={<SchulePage />} />
                    <Route path="schule/admin" element={<SchuleAdminPage />} />
                    <Route path="einstellungen" element={<EinstellungenPage />} />

                    {/* Legacy ERP routes — reachable, hidden from main nav */}
                    <Route path="buchhaltung" element={<BuchhaltungLayout />}>
                      <Route index element={<BuchhaltungOverviewPage />} />
                      <Route path="kontenplan" element={<ChartOfAccountsPage />} />
                      <Route path="neu" element={<NewEntryPage />} />
                    </Route>
                    <Route path="verkauf" element={<VerkaufLayout />}>
                      <Route index element={<VerkaufOverviewPage />} />
                      <Route path="neu" element={<NewInvoicePage />} />
                      <Route
                        path="rechnungen/:invoiceId"
                        element={<InvoiceDetailPage />}
                      />
                      <Route path="kunden" element={<CustomersPage />} />
                      <Route path="produkte" element={<ProductsPage />} />
                    </Route>
                    <Route path="einkauf" element={<EinkaufLayout />}>
                      <Route index element={<EinkaufOverviewPage />} />
                      <Route path="bestellungen" element={<OrdersPage />} />
                      <Route path="bestellungen/neu" element={<NewOrderPage />} />
                      <Route
                        path="bestellungen/:orderId"
                        element={<OrderDetailPage />}
                      />
                      <Route path="wareneingaenge" element={<GoodsReceiptsPage />} />
                      <Route path="rechnungen" element={<VendorInvoicesPage />} />
                      <Route path="rechnungen/neu" element={<NewVendorInvoicePage />} />
                      <Route
                        path="rechnungen/:invoiceId"
                        element={<VendorInvoiceDetailPage />}
                      />
                      <Route path="zahlungen" element={<VendorPaymentsPage />} />
                      <Route path="lieferanten" element={<SuppliersPage />} />
                      <Route path="produkte" element={<PurchaseProductsPage />} />
                    </Route>
                    <Route path="berichte" element={<BerichteLayout />}>
                      <Route index element={<BerichteOverviewPage />} />
                      <Route path="susa" element={<TrialBalancePage />} />
                      <Route path="kontenblatt" element={<AccountLedgerPage />} />
                      <Route
                        path="kontenblatt/:accountNumber"
                        element={<AccountLedgerPage />}
                      />
                      <Route path="guv" element={<IncomeStatementPage />} />
                      <Route path="bilanz" element={<BalanceSheetPage />} />
                      <Route path="offen" element={<OpenItemsPage />} />
                      <Route path="abschluss" element={<AbschlussPage />} />
                    </Route>

                    {/* Compatibility redirects from Phase-1 paths */}
                    <Route
                      path="lernmodus"
                      element={<Navigate to="/ueben" replace />}
                    />
                    <Route
                      path="lernmodus/aufgaben/:taskId"
                      element={<LernmodusTaskRedirect />}
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Route>
              </Routes>
            </DataBackendProvider>
          </EntitlementProvider>
        </OrgProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
