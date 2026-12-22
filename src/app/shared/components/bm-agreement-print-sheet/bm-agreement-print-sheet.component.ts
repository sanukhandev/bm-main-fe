import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Input, inject } from '@angular/core';
import { Branch } from '../../../core/branch-context/branch.models';
import { Customer } from '../../models/customer.models';
import {
  OwnerAgreement,
  TenantAgreement,
  formatAgreementPurpose,
} from '../../models/agreement.models';
import { Property } from '../../models/property.models';
import { buildPrintableUnits, PrintableProperty } from './agreement-print-units';
import { formatUaeDate, numberToWords } from '../../utils/uae-formatters';

type PrintableAgreement = OwnerAgreement | TenantAgreement;

const AGREEMENT_PRINT_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap';

export interface PrintableParty {
  name?: string | null;
  role?: string | null;
  customer?: Customer | null;
}

export type { PrintableProperty } from './agreement-print-units';

interface PrintableClause {
  en: string;
  ar: string;
}

const AGREEMENT_PRINT_STYLES = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; }
  body { font-family: 'Noto Sans Arabic', Arial, Tahoma, sans-serif; font-size: 8.2pt; line-height: 1.3; }
  .agreement-print-sheet { display: none; background: #fff; color: #000; }
  body.print-window { width: 210mm; }
  body.print-window .agreement-print-sheet {
    display: flow-root;
    width: 210mm;
    margin: 0;
    padding: 35mm 8mm 2mm;
    overflow-wrap: anywhere;
  }
  .print-window.fallback-fonts { font-family: Arial, Tahoma, sans-serif; }
  .print-window .print-section { margin-top: 1.5mm; }
  .print-window .print-table th, .print-window .print-table td { padding: 0.8mm 1.2mm; }
  .unit-summary { border: 1px solid #000; padding: 1mm 1.5mm; font-size: 7.6pt; line-height: 1.25; overflow-wrap: anywhere; }
  .unit-summary p { margin: 0; }
  .unit-summary p + p { margin-top: 0.7mm; }
  .unit-summary .unit-detail { white-space: pre-line; }
  .print-window.compact .print-section { margin-top: 1mm; }
  .print-window.compact .print-section h2 { margin-bottom: 0.5mm; }
  .print-window.compact .print-table th, .print-window.compact .print-table td { padding: 0.5mm 1mm; }
  .print-window.compact .print-signatures { margin-top: 1.5mm; }
  .print-window.compact .unit-summary { padding: 0.6mm 1mm; }
  .print-window.compact .unit-summary p + p { margin-top: 0.4mm; }
  .print-controls { padding: 12px; font: 14px Arial, sans-serif; background: #fff3cd; }
  .print-controls button { margin: 4px; }
  .print-header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1fr);
    align-items: end;
    column-gap: 3mm;
    border-bottom: 1.5px solid #000;
    padding-bottom: 1.5mm;
    margin-bottom: 2mm;
    min-height: 10mm;
  }
  .print-title-area { grid-column: 2; text-align: center; }
  .print-title-area h1 { margin: 0; font-size: 13pt; font-weight: 800; letter-spacing: 0.2px; line-height: 1.2; }
  .print-created-on {
    grid-column: 1;
    font-size: 7.8pt;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .print-agreement-no {
    grid-column: 3;
    justify-self: end;
    display: flex;
    align-items: baseline;
    gap: 1mm;
    min-width: 0;
    max-width: 100%;
  }
  .print-agreement-val {
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 0.2px;
    min-width: 0;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .print-section { margin-top: 2.2mm; break-inside: avoid; page-break-inside: avoid; }
  .print-section h2 { margin: 0 0 1mm; font-size: 8pt; font-weight: 700; text-transform: uppercase; }
  .print-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .print-table th, .print-table td { border: 1px solid #000; padding: 1.25mm 1.5mm; vertical-align: middle; overflow-wrap: anywhere; font-size: 7.6pt; line-height: 1.25; }
  .capitalize-text { text-transform: capitalize; }
  .room-subtext { font-size: 6.8pt; font-weight: 400; }
  .party-table th, .party-table td { width: 25%; }
  .owner-party-table th, .owner-party-table td { width: 20%; }
  .property-table .empty-row td { text-align: center; }
  .services-table th:nth-child(1), .services-table td:nth-child(1) { width: 23%; }
  .services-table th:nth-child(2), .services-table td:nth-child(2) { width: 44%; }
  .services-table th:nth-child(3), .services-table td:nth-child(3) { width: 33%; }
  .payment-table th:nth-child(1), .payment-table td:nth-child(1) { width: 14%; }
  .payment-table th:nth-child(2), .payment-table td:nth-child(2) { width: 22%; }
  .payment-table th:nth-child(3), .payment-table td:nth-child(3) { width: 18%; }
  .payment-table th:nth-child(4), .payment-table td:nth-child(4) { width: 16%; }
  .payment-table th:nth-child(5), .payment-table td:nth-child(5) { width: 30%; }
  .payment-table th, .payment-table td { font-size: 7.3pt; }
  .terms-table { font-size: 7.1pt; line-height: 1.25; }
  .terms-table td:first-child { width: 3.5%; text-align: center; font-weight: 700; vertical-align: top; }
  .terms-table td:nth-child(2) { width: 48.25%; padding: 1mm 1.3mm; vertical-align: top; text-align: left; line-height: 1.25; }
  .terms-table td:nth-child(3) { width: 48.25%; padding: 1mm 1.3mm; vertical-align: top; direction: rtl; text-align: right; line-height: 1.4; }
  .print-signatures { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 2.8mm; break-inside: avoid; page-break-inside: avoid; }
  .print-signatures td { width: 33.33%; border: 0; padding: 0 1mm; text-align: center; height: 14mm; vertical-align: bottom; font-size: 7.4pt; line-height: 1.3; }
  .signature-line { display: block; border-bottom: 1.2px solid #000; margin: 0 3mm 1mm; height: 7mm; }
  @page { size: A4 portrait; margin: 0; }
  @media print {
    html, body { width: 210mm; height: auto; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
    body.print-window .agreement-print-sheet { width: 210mm; margin: 0; padding: 35mm 8mm 2mm; overflow: visible; }
    .print-controls { display: none !important; }
    .print-section, .print-table tr, .print-signatures { break-inside: avoid; page-break-inside: avoid; }
  }
`;

@Component({
  selector: 'bm-agreement-print-sheet',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="agreement-print-sheet" aria-label="Printable agreement">
      <header class="print-header">
        <div class="print-created-on">
          <b>Created On / تاريخ الإنشاء:</b> {{ formatDate(agreement.created_at) }}
        </div>
        <div class="print-title-area">
          <h1>
            {{ isOwnerAgreement ? 'LEASE AGREEMENT / اتفاقية إيجار' : 'TENANCY AGREEMENT / اتفاقية إيجار' }}
          </h1>
        </div>
        <div class="print-agreement-no">
          <span class="print-agreement-label">Agreement No:</span>
          <span class="print-agreement-val">{{ display(agreement.agreement_no) }}</span>
        </div>
      </header>

      @if (isOwnerAgreement) {
        <section class="print-section">
          <h2>OWNER DETAILS / بيانات المالك</h2>
          <table class="print-table party-table owner-party-table">
            <thead>
              <tr>
                <th>Owner Name / اسم المالك</th>
                <th>Leaser Name / اسم المؤجر</th>
                <th>License / ID No / رقم<br />الرخصة/الهوية</th>
                <th>Contact / التواصل</th>
                <th>Email Id</th>
                <th>Address / العنوان</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{{ partyName(firstParty, firstPartyName) }}</strong>
                </td>
                <td>
                  <strong>{{ ownerLeaserName() }}</strong>
                </td>
                <td>{{ ownerRepresentativeIdentity() }}</td>
                <td>{{ ownerRepresentativePhone() }}</td>
                <td>{{ ownerRepresentativeEmail() }}</td>
                <td>{{ partyAddress(firstParty, !isOwnerAgreement) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      } @else {
        <section class="print-section">
          <h2>LESSOR DETAILS / بيانات المؤجر</h2>
          <table class="print-table party-table lessor-table">
            <thead>
              <tr>
                <th>Leaser Name / اسم المؤجر</th>
                <th>License / ID No / رقم الرخصة/الهوية</th>
                <th>Contact / التواصل</th>
                <th>Address / العنوان</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{{ branchBusinessName() }}</strong>
                </td>
                <td>{{ branchBusinessLicense() }}</td>
                <td>{{ branchBusinessContact() }}</td>
                <td>{{ branchBusinessAddress() }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      }

      <section class="print-section">
        <h2>TENANT DETAILS / بيانات المستأجر</h2>
        @if (isOwnerAgreement) {
          <table class="print-table party-table tenant-table">
            <thead>
              <tr>
                <th>Tenant Name / اسم المستأجر</th>
                <th>License / ID No / رقم الرخصة/الهوية</th>
                <th>Contact / التواصل</th>
                <th>Address / العنوان</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{{ branchBusinessName() }}</strong>
                </td>
                <td>{{ branchBusinessLicense() }}</td>
                <td>{{ branchBusinessContact() }}</td>
                <td>{{ branchBusinessAddress() }}</td>
              </tr>
            </tbody>
          </table>
        } @else {
          <table class="print-table party-table tenant-table">
            <thead>
              <tr>
                <th>Tenant Name / اسم المستأجر</th>
                <th>License / ID No</th>
                <th>Cont No</th>
                <th>Email Id</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{{ partyName(secondParty, secondPartyName) }}</strong>
                </td>
                <td>{{ partyIdentity(secondParty, false) }}</td>
                <td>{{ partyContact(secondParty, false) }}</td>
                <td>{{ partyEmail(secondParty) }}</td>
                <td>{{ partyAddress(secondParty, false) }}</td>
              </tr>
            </tbody>
          </table>
        }
      </section>

      <section class="print-section">
        <h2>LEASED PROPERTY / العقار المؤجر</h2>
        <table class="print-table property-table">
          <colgroup>
            <col style="width: 15%" /><col span="2" style="width: 10%" />
            <col style="width: 10%" /><col style="width: 10%" /><col style="width: 10%" />
            <col style="width: 10%" /><col style="width: 11%" /><col style="width: 24%" />
          </colgroup>
          <thead>
            <tr>
              <th>Category</th>
              <th>Number of Units / Room</th>
              <th>Unit No / Makkani No</th>
              <th>PLOT NO:</th>
              <th>{{ isOwnerAgreement ? 'File no' : 'FILE NO' }}</th>
              <th>Usage</th>
              <th>LAND MARK</th>
              <th>Area / المساحة</th>
              <th>Address / العنوان</th>
            </tr>
          </thead>
          <tbody>
            @for (property of properties; track $index) {
              <tr>
                <td class="capitalize-text">
                  {{ formatPropertyType(getPropertyField(property, 'property_type')) }}
                </td>
                <td>
                  {{ propertyUnitsCount(property) }}
                </td>
                <td>{{ propertyUnitNumbers(property) }}</td>
                <td>{{ getPropertyField(property, 'plot_number') }}</td>
                <td>{{ display(agreement.file_no) }}</td>
                <td>{{ formatPropertyUsage(getPropertyField(property, 'usage')) }}</td>
                <td>{{ getPropertyField(property, 'landmark') }}</td>
                <td>{{ propertyArea(property) }}</td>
                <td>{{ propertyAddress(property) }}</td>
              </tr>
            } @empty {
              <tr class="empty-row">
                <td colspan="9">No property details recorded / لا توجد تفاصيل عقار مسجلة</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <section class="print-section">
        <h2>UTILITIES, FURNISHING &amp; PARKING / الخدمات والأثاث</h2>
        <table class="print-table">
          <thead>
            <tr>
              <th>Electricity &amp; Water / الكهرباء والمياه</th>
              <th>Sewage / الصرف الصحي</th>
              <th>Air Conditioning / التكييف</th>
              <th>Furniture / الأثاث</th>
              <th>Parking No / رقم الموقف</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{{ payerLabel(effectiveElectricityPayer) }}</td>
              <td>{{ payerLabel(agreement.sewage_payer) }}</td>
              <td>{{ inclusionLabel(agreement.air_conditioning) }}</td>
              <td>{{ furnishingLabel(agreement.furnishing_status) }}</td>
              <td>{{ display(agreement.parking_no) }}</td>
            </tr>
            @if (utilityPayerDetails) {
              <tr><td colspan="5"><b>Utilities by property / الخدمات حسب العقار:</b> {{ utilityPayerDetails }}</td></tr>
            }
            @if (unitUtilityDetails) {
              <tr><td colspan="5"><b>Unit utility details / تفاصيل خدمات الوحدات:</b> {{ unitUtilityDetails }}</td></tr>
            }
            @if (agreement.electricity_account_no) {
              <tr><td colspan="5"><b>Electricity &amp; Water A/C No / رقم الحساب:</b> {{ display(agreement.electricity_account_no) }}</td></tr>
            }
            <tr><td colspan="5"><b>Premise ID / Account No / رقم الموقع والحساب:</b> {{ premiseIds() }}</td></tr>
          </tbody>
        </table>
      </section>

      <section class="print-section">
        <h2>LEASE PERIOD / فترة الإيجار</h2>
        <table class="print-table">
          <thead>
            <tr>
              <th>Lease Start / بداية الإيجار</th>
              <th>Lease End / نهاية الإيجار</th>
              <th>Duration / المدة الزمنية</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>{{ formatDate(agreement.start_date) }}</strong>
              </td>
              <td>
                <strong>{{ formatDate(agreement.end_date) }}</strong>
              </td>
              <td>
                <strong>{{ duration }}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      @if (agreement.purpose || agreement.furniture_provided) {
        <section class="print-section">
          <h2>OCCUPANCY &amp; FURNISHING / الغرض والأثاث</h2>
          <table class="print-table">
            <tbody>
              @if (agreement.purpose) {
                <tr>
                  <th style="width: 24%">Purpose / الغرض</th>
                  <td>{{ formatPurpose(agreement.purpose) }}</td>
                </tr>
              }
              @if (agreement.furniture_provided) {
                <tr>
                  <th style="width: 24%">Furniture Provided / الأثاث المقدم</th>
                  <td style="white-space: pre-line;">{{ agreement.furniture_provided }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }

      <section class="print-section">
        <h2>PAYMENT TERMS / شروط الدفع</h2>
        <table class="print-table payment-table">
          <thead>
            <tr>
              <th>Total Rent / إجمالي الإيجار</th>
              <th>In Words</th>
              <th>Mode of Pay</th>
              <th>Payment Count / Frequency</th>
              <th>Deposit</th>
              <th>Mode of Pay</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{{ money(agreement.total_amount) }}</td>
              <td>{{ amountInWords(agreement.total_amount) }}</td>
              <td>{{ formatPaymentMode(agreement.payment_mode) }} @if (agreement.payment_mode === 'cheque' && agreement.cheque_type) { · {{ formatStatus(agreement.cheque_type) }} }</td>
              <td>{{ paymentCountFrequency }}</td>
              <td>{{ depositAmount }}</td>
              <td>{{ depositPaymentMode }}</td>
            </tr>
            <tr>
              <td colspan="6"><b>REMARKS:</b> {{ agreementTerms }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      @if (agreement.additional_payments?.length) {
        <section class="print-section">
          <h2>OTHER PAYMENT TERMS / شروط دفع أخرى</h2>
          <table class="print-table">
            <thead>
              <tr>
                <th>Particulars / التفاصيل</th>
                <th>Due Date / الاستحقاق</th>
                <th>Amount / المبلغ</th>
                <th>Mode / الطريقة</th>
                <th>Terms / الشروط</th>
              </tr>
            </thead>
            <tbody>
              @for (item of agreement.additional_payments; track $index) {
                <tr>
                  <td>{{ displayPaymentParticulars(item.particulars) }}</td>
                  <td>{{ formatDate(item.due_date) }}</td>
                  <td>{{ money(item.amount) }}</td>
                  <td>{{ formatPaymentMode(item.payment_mode) }}</td>
                  <td>{{ display(item.terms) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }

      <section class="print-section">
        <h2>TERMS AND CONDITIONS / الشروط والأحكام</h2>
        <table class="print-table terms-table">
          <tbody>
            @for (clause of clauses; track $index; let i = $index) {
              <tr>
                <td>{{ i + 1 }}.</td>
                <td>{{ clause.en }}</td>
                <td dir="rtl">{{ clause.ar }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <table class="print-signatures">
        <tbody>
          <tr>
            <td>
              <span class="signature-line"></span><strong>Lessor Signature / Stamp</strong><br />
              توقيع وختم المؤجر
            </td>
            <td><span class="signature-line"></span><strong>Witness</strong><br />الشاهد</td>
            <td>
              <span class="signature-line"></span><strong>Tenant Signature / Stamp</strong><br />
              توقيع وختم المستأجر
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  `,
  styles: [AGREEMENT_PRINT_STYLES],
})
export class BmAgreementPrintSheetComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) agreement!: PrintableAgreement;
  @Input({ required: true }) firstPartyName = '';
  @Input({ required: true }) secondPartyName = '';
  @Input({ required: true }) firstPartyRole = '';
  @Input({ required: true }) secondPartyRole = '';
  @Input() firstParty: PrintableParty | null = null;
  @Input() secondParty: PrintableParty | null = null;
  @Input() branch: Branch | null = null;
  @Input() isOwnerAgreement = false;
  @Input() properties: PrintableProperty[] = [];

  readonly business = {
    name: 'BAITHUL MADEENA REAL ESTATE',
    licenseId: '1014157',
    address: 'United Arab Emirates',
    contact: '092236364, 055 4191214',
  };

  private readonly tenantClauses: PrintableClause[] = [
    {
      en: 'In the case of vacating the property, the tenant must deliver the property as it was received, settle all financial amount, maintenance work, handover the clearance and the keys, and in the event of non-compliance and delay in delivery, the rent is calculated until the date of delivery.',
      ar: 'في حالة إخلاء العقار يجب على المستأجر تسليم العقار كما استلمه وتسوية جميع الأمور المالية وأعمال الصيانة وتسليم براءة الذمة والمفاتيح، وفي حالة عدم الالتزام والتأخير في التسليم يتم احتساب الإيجار حتى تاريخ التسليم.',
    },
    {
      en: 'In case of cancellation of the contract before the expiration period of the agreement, both parties should be agreed.',
      ar: 'في حالة إلغاء العقد قبل انتهاء مدة الاتفاقية يجب أن يتفق الطرفان.',
    },
    {
      en: 'If tenant delayed the payment / cheque bounced to the lessor then tenant must pay 2% fine for every 15 days.',
      ar: 'في حالة تأخر المستأجر في دفع الإيجار أو ارتجاع الشيك يجب على المستأجر دفع غرامة 2٪ كل 15 يوماً.',
    },
    {
      en: 'If the lease contract includes electricity and water, there is no need to obtain a clearance from the tenant.',
      ar: 'إذا كان عقد الإيجار يشمل الكهرباء والمياه فلا داعي لاستخراج براءة ذمة من المستأجر.',
    },
  ];

  private readonly ownerClauses: PrintableClause[] = [
    {
      en: 'The tenant has the right to lease the property without referring to the lessor.',
      ar: 'يحق للمستأجر تأجير العقار دون الرجوع إلى المؤجر.',
    },
    {
      en: 'If required, the tenant has the right to do any maintenance works or alteration.',
      ar: 'عند الحاجة يحق للمستأجر القيام بأعمال الصيانة أو التعديلات.',
    },
    {
      en: 'If tenant needed any clearance, or any documents of the property (Site Plan, Title Deed, Power of Attorney), it must be provided by the lessor.',
      ar: 'في حال طلب المستأجر أي براءة ذمة أو مستندات للعقار مثل مخطط الموقع أو سند الملكية أو التوكيل يجب أن يوفرها المؤجر.',
    },
    {
      en: 'In the event of cancellation of the lease contract from the tenant, he must warn the lessor 3 months in advance and refund the deposit to the tenant.',
      ar: 'في حالة إلغاء عقد الإيجار من المستأجر يجب عليه إنذار المؤجر قبل ثلاثة أشهر وإرجاع مبلغ التأمين للمستأجر.',
    },
    {
      en: 'The lessor does not have the right to cancel the lease without the consent of the tenant.',
      ar: 'لا يحق للمؤجر إلغاء عقد الإيجار دون موافقة المستأجر.',
    },
  ];

  formatDate = formatUaeDate;

  formatPurpose(value?: string | null): string {
    return formatAgreementPurpose(value);
  }

  openPrintWindow(): void {
    if (typeof window === 'undefined') return;
    const source = this.host.nativeElement.querySelector('.agreement-print-sheet') as HTMLElement | null;
    if (!source) return;
    const printWindow = window.open('', '_blank', 'popup');
    if (!printWindow) {
      window.alert('Allow popups to open the agreement print preview.');
      return;
    }
    printWindow.document.open();
    printWindow.document.write(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Agreement</title><link data-agreement-fonts rel="stylesheet" href="${AGREEMENT_PRINT_FONT_URL}"><style>${AGREEMENT_PRINT_STYLES}</style></head><body class="print-window">${source.outerHTML}</body></html>`,
    );
    printWindow.document.close();
    printWindow.document.title = `Agreement ${this.display(this.agreement?.agreement_no)}`;
    void this.preparePrintWindow(printWindow);
  }

  private async waitForPrintFonts(doc: Document): Promise<boolean> {
    const load = async (): Promise<boolean> => {
      const link = doc.querySelector<HTMLLinkElement>('link[data-agreement-fonts]');
      if (!link) return false;
      if (!link.sheet) {
        if (doc.readyState === 'complete') return false;
        const loaded = await new Promise<boolean>((resolve) => {
          const finish = (success: boolean) => {
            link.removeEventListener('load', onLoad);
            link.removeEventListener('error', onError);
            resolve(success);
          };
          const onLoad = () => finish(true);
          const onError = () => finish(false);
          link.addEventListener('load', onLoad, { once: true });
          link.addEventListener('error', onError, { once: true });
        });
        if (!loaded) return false;
      }
      if (!doc.fonts?.load) return false;
      // Request both Latin and Arabic faces before measuring the sheet.
      const faces = await Promise.all([
        doc.fonts.load('400 8.2pt "Noto Sans Arabic"', 'Agreement'),
        doc.fonts.load('400 8.2pt "Noto Sans Arabic"', 'العربية'),
      ]);
      await doc.fonts.ready;
      return faces.every((list) => list.length > 0 && list.every((face) => face.status === 'loaded'));
    };
    let timer: number | undefined;
    try {
      return await Promise.race([
        load().catch(() => false),
        new Promise<boolean>((resolve) => { timer = window.setTimeout(() => resolve(false), 4000); }),
      ]);
    } finally {
      if (timer !== undefined) window.clearTimeout(timer);
    }
  }

  private async preparePrintWindow(printWindow: Window, useFallbackFonts = false): Promise<void> {
    const doc = printWindow.document;
    doc.querySelector('.print-controls')?.remove();
    if (useFallbackFonts) {
      doc.body.classList.add('fallback-fonts');
    } else {
      const ready = await this.waitForPrintFonts(doc);
      if (printWindow.closed) return;
      if (!ready) {
        const controls = doc.createElement('div');
        controls.className = 'print-controls';
        controls.setAttribute('role', 'alert');
        const message = doc.createElement('p');
        message.textContent = 'Agreement fonts could not be confirmed. Retry or use fallback fonts to measure the print layout.';
        const retry = doc.createElement('button');
        retry.textContent = 'Retry fonts';
        retry.onclick = () => { void this.preparePrintWindow(printWindow); };
        const fallback = doc.createElement('button');
        fallback.textContent = 'Use fallback fonts';
        fallback.onclick = () => { void this.preparePrintWindow(printWindow, true); };
        const close = doc.createElement('button');
        close.textContent = 'Close preview';
        close.onclick = () => printWindow.close();
        controls.append(message, retry, fallback, close);
        doc.body.prepend(controls);
        return;
      }
    }
    const sheet = doc.querySelector('.agreement-print-sheet') as HTMLElement | null;
    if (!sheet) return;
    const pageHeight = doc.createElement('div');
    pageHeight.style.cssText = 'position:absolute;visibility:hidden;height:297mm;width:1px;';
    doc.body.appendChild(pageHeight);
    const limit = pageHeight.getBoundingClientRect().height - 1;
    pageHeight.remove();
    const fitsWidth = () => sheet.scrollWidth <= sheet.clientWidth + 1;
    const fits = () => sheet.getBoundingClientRect().height <= limit && fitsWidth();
    if (!fits()) doc.body.classList.add('compact');
    if (fits()) {
      printWindow.focus();
      printWindow.print();
      return;
    }
    const controls = doc.createElement('div');
    controls.className = 'print-controls';
    controls.setAttribute('role', 'alert');
    const message = doc.createElement('p');
    message.textContent = fitsWidth()
      ? 'This agreement exceeds one A4 page. Print all content on multiple pages or close this preview to revise it.'
      : 'This agreement exceeds the printable width. Close this preview and revise the content before printing.';
    controls.append(message);
    if (fitsWidth()) {
      const button = doc.createElement('button');
      button.textContent = 'Print all pages';
      button.onclick = () => { controls.remove(); printWindow.focus(); printWindow.print(); };
      controls.append(button);
    }
    const close = doc.createElement('button');
    close.textContent = 'Close preview';
    close.onclick = () => printWindow.close();
    controls.append(close);
    doc.body.prepend(controls);
  }

  get clauses(): PrintableClause[] {
    return this.isOwnerAgreement ? this.ownerClauses : this.tenantClauses;
  }

  get branchName(): string {
    return (
      this.branch?.name || (this.agreement?.branch_id ? `Branch #${this.agreement.branch_id}` : '—')
    );
  }

  get duration(): string {
    if (!this.agreement?.start_date || !this.agreement?.end_date) return '—';
    const start = new Date(`${this.agreement.start_date}T00:00:00Z`);
    const end = new Date(`${this.agreement.end_date}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 1);

    const addMonths = (date: Date, months: number): Date => {
      const result = new Date(date);
      const day = result.getUTCDate();
      result.setUTCDate(1);
      result.setUTCMonth(result.getUTCMonth() + months);
      const lastDay = new Date(
        Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
      ).getUTCDate();
      result.setUTCDate(Math.min(day, lastDay));
      return result;
    };

    let years = end.getUTCFullYear() - start.getUTCFullYear();
    let cursor = addMonths(start, years * 12);
    if (cursor > end) {
      years -= 1;
      cursor = addMonths(start, years * 12);
    }

    let months =
      (end.getUTCFullYear() - cursor.getUTCFullYear()) * 12 +
      end.getUTCMonth() -
      cursor.getUTCMonth();
    cursor = addMonths(cursor, months);
    if (cursor > end) {
      months -= 1;
      cursor = addMonths(cursor, months);
    }

    const days = Math.max(0, Math.round((end.getTime() - cursor.getTime()) / 86_400_000));
    const parts = (
      [
        [years, 'year'],
        [months, 'month'],
        [days, 'day'],
      ] as Array<[number, string]>
    )
      .filter(([value]) => value > 0)
      .map(([value, unit]) => `${value} ${unit}${value === 1 ? '' : 's'}`);

    return parts.join(' ') || '0 days';
  }

  get paymentTerms(): string {
    const count = this.display(this.agreement?.payment_count);
    const frequency = this.display(this.agreement?.payment_frequency);
    const mode = this.formatPaymentMode(this.agreement?.payment_mode);
    return `${count} ${frequency} · ${mode}`;
  }

  get agreementTerms(): string {
    const terms = [this.agreement?.terms_text, this.agreement?.notes].filter(Boolean).join(' · ');
    return this.display(terms);
  }

  get unitGroups() {
    return buildPrintableUnits(this.properties, this.isOwnerAgreement, this.agreement?.electricity_water_payer || this.agreement?.utilities_paid_by);
  }

  get effectiveElectricityPayer(): string {
    const explicit = this.agreement.electricity_water_payer || this.agreement.utilities_paid_by;
    if (explicit) return explicit;
    const payers = [...new Set(this.unitGroups.map(group => group.payer).filter(Boolean))];
    return payers.length === 1 && this.unitGroups.every(group => group.payer === payers[0]) ? payers[0] : '';
  }

  get utilityPayerDetails(): string {
    if (this.effectiveElectricityPayer) return '';
    return this.unitGroups.filter(group => group.payer)
      .map(group => `${group.label}: ${this.payerLabel(group.payer)}`).join(' · ');
  }

  get unitUtilityDetails(): string {
    return this.unitGroups.flatMap(group => group.units
      .map(unit => {
        const details = unit.extraUtilities || group.sharedUtilities;
        return details ? `${unit.number}: ${details}` : '';
      }).filter(Boolean)).join(' · ');
  }

  propertyArea(property: PrintableProperty): string {
    const value = this.propertyValue(property);
    return value.area == null || value.area === '' ? '—' : [value.area, value.area_unit?.toUpperCase()].filter(Boolean).join(' ');
  }

  payerLabel(value?: string | null): string {
    return value === 'owner' ? 'Lessor / المؤجر' : value === 'tenant' ? 'Tenant / المستأجر' : '—';
  }

  inclusionLabel(value?: string | null): string {
    return value === 'included' ? 'Included / شامل' : value === 'excluded' ? 'Excluded / غير شامل' : '—';
  }

  premiseIds(): string {
    const roomDetails = this.properties.flatMap((item) => {
      const property = item.property || item;
      const rooms = property.rooms || [];
      const selectedIds = new Set((item.room_ids || []).map(Number));
      return rooms
        .filter((room) => this.isOwnerAgreement || (room.id != null && selectedIds.has(Number(room.id))))
        .map((room) => room.details || '')
        .filter(Boolean);
    });
    return [...roomDetails, this.agreement.premise_id || '']
      .filter((value): value is string => typeof value === 'string' && value.trim() !== '')
      .flatMap(value => value.split(',').map(item => item.trim()).filter(Boolean))
      .filter((value, index, values) => values.indexOf(value) === index)
      .join(', ') || '—';
  }

  furnishingLabel(value?: string | null): string {
    return value === 'furnished' ? 'Furnished / مفروش' : value === 'unfurnished' ? 'Unfurnished / غير مفروش' : '—';
  }

  get paymentCountFrequency(): string {
    return [this.display(this.agreement?.payment_count), this.agreement?.payment_frequency
      ? this.formatStatus(this.agreement.payment_frequency) : ''].filter(Boolean).join(' / ');
  }

  get depositAmount(): string {
    if (!this.agreement.installments && !this.agreement.additional_payments) return '—';
    const total = this.depositLines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
    return total > 0 ? this.money(total.toFixed(2)) : 'NIL';
  }

  get depositPaymentMode(): string {
    const modes = [...new Set(this.depositLines.map(line => line.payment_mode).filter((mode): mode is string => !!mode))];
    return modes.map(mode => this.formatPaymentMode(mode)).join(', ') || '—';
  }

  private get depositLines(): Array<{ amount: string | number; payment_mode?: string }> {
    const additional = this.agreement?.additional_payments || [];
    const scheduled = (this.agreement?.installments || []).filter((line) =>
      (!line.is_extra || additional.length === 0) && ['security', 'security_deposit'].includes(line.category),
    );
    return [
      ...scheduled,
      ...additional.filter((line) => ['security', 'security_deposit'].includes(line.category)),
    ];
  }

  displayPaymentParticulars(value: string): string {
    return this.display(value.replace(/security deposit/gi, 'Deposit'));
  }

  propertyUnitNumbers(property: PrintableProperty): string {
    const value = this.propertyValue(property);
    const group = buildPrintableUnits([property], this.isOwnerAgreement)[0];
    const numbers = group.units.map(unit => unit.number).filter(number => number !== '—');
    const reference = value.unit_number?.trim();
    if (reference && !numbers.includes(reference)) {
      const label = value.unit_number_type === 'makkani' ? 'Makkani No' :
        value.unit_number_type === 'title_deed' ? 'Title Deed No' :
        value.unit_number_type === 'property' ? 'Property No' : 'Unit No';
      numbers.push(`${label}: ${reference}`);
    }
    return numbers.join(', ') || '—';
  }

  propertyUnitsCount(property: PrintableProperty): string {
    if (!this.isOwnerAgreement) {
      return property.room_ids ? String(new Set(property.room_ids.map(Number)).size) : '—';
    }
    const value = this.propertyValue(property);
    return String(value.rooms_count ?? value.rooms?.length ?? '—');
  }

  propertyFileAndCode(property: PrintableProperty): string {
    const name = this.getPropertyField(property, 'name');
    const code = this.getPropertyField(property, 'property_code');
    const fileNo = this.agreement?.file_no;
    const base = [name, code].filter((v) => v && v !== '—').join(' / ') || '—';
    return fileNo ? `${base} (File: ${fileNo})` : base;
  }

  formatPropertyType(type?: string | null): string {
    if (!type || type === '—') return '—';
    const map: Record<string, string> = {
      apartment: 'Apartment / شقة',
      building: 'Building',
      flats: 'Flats',
      villa: 'Villa / فيلا',
      shop: 'Shop / محل',
      store: 'Store',
      office: 'Office / مكتب',
      bedspace: 'Bedspace',
      labor_camp: 'Labor Camp / سكن عمال',
      warehouse: 'Warehouse / مستودع',
      workshop: 'Workshop',
      land: 'Land / أرض',
      garage: 'Garage / كراج',
    };
    return map[type.toLowerCase()] || this.formatStatus(type);
  }

  formatPropertyUsage(usage?: string | null): string {
    if (!usage || usage === '—') return '—';
    const map: Record<string, string> = {
      residential: 'Residential',
      commercial: 'Commercial',
      residential_commercial: 'Residential/Commercial',
      others: 'Others',
    };
    return map[usage.toLowerCase()] || this.formatStatus(usage);
  }

  partyName(party: PrintableParty | null, fallback: string): string {
    return this.display(party?.name || fallback);
  }

  partyRole(party: PrintableParty | null, fallback: string): string {
    return this.display(party?.role || fallback);
  }

  partyCustomer(party: PrintableParty | null): Customer | null {
    return party?.customer || null;
  }

  branchBusinessName(): string {
    return this.display(this.branch?.legal_name?.trim() || this.branch?.name);
  }

  branchBusinessAddress(): string {
    const address = [
      this.branch?.address_line_1,
      this.branch?.address_line_2,
      this.branch?.city,
      this.branch?.state_or_emirate,
    ].filter(Boolean).join(', ');
    return address || '—';
  }

  branchBusinessLicense(): string {
    return this.display(this.branch?.license_id?.trim());
  }

  branchBusinessContact(): string {
    return this.display(this.branch?.phone?.trim());
  }

  ownerLeaserName(): string {
    const customer = this.partyCustomer(this.firstParty);
    const representative = customer?.representative;
    if (!representative?.name) return this.partyName(this.firstParty, this.firstPartyName);
    return `${representative.name}${representative.relationship ? ` (${representative.relationship})` : ''}`;
  }

  ownerRepresentativeIdentity(): string {
    const customer = this.partyCustomer(this.firstParty);
    const representativeIdentity = customer?.representative?.identity_no;
    return representativeIdentity
      ? `${representativeIdentity} (L)`
      : `${this.display(customer?.identity_no || customer?.company_registration_no)} (O)`;
  }

  ownerRepresentativePhone(): string {
    const customer = this.partyCustomer(this.firstParty);
    const representativePhone = customer?.representative?.phone;
    return representativePhone
      ? `${representativePhone} (L)`
      : `${this.display(customer?.phone)} (O)`;
  }

  ownerRepresentativeEmail(): string {
    const customer = this.partyCustomer(this.firstParty);
    const representativeEmail = customer?.representative?.email;
    return representativeEmail
      ? `${representativeEmail} (L)`
      : `${this.display(customer?.email)} (O)`;
  }

  partyIdentity(party: PrintableParty | null, useBusiness: boolean): string {
    if (useBusiness) return this.business.licenseId;
    const customer = this.partyCustomer(party);
    return this.display(customer?.identity_no || customer?.company_registration_no);
  }

  partyContact(party: PrintableParty | null, useBusiness: boolean): string {
    if (useBusiness) return this.business.contact;
    return this.display(this.partyCustomer(party)?.phone);
  }

  partyEmail(party: PrintableParty | null): string {
    return this.display(this.partyCustomer(party)?.email);
  }

  partyAddress(party: PrintableParty | null, useBusiness: boolean): string {
    const customer = this.partyCustomer(party);
    return customer
      ? this.customerAddress(customer)
      : this.display(useBusiness ? this.business.address : '');
  }

  customerAddress(customer: Customer): string {
    return (
      [customer.address_line_1, customer.address_line_2, customer.city, customer.state_or_emirate]
        .filter(Boolean)
        .join(', ') || '—'
    );
  }

  propertyAddress(property: PrintableProperty): string {
    const value = this.propertyValue(property);
    return (
      [value.address_line_1, value.address_line_2, value.city, value.state_or_emirate]
        .filter(Boolean)
        .join(', ') || '—'
    );
  }

  propertyValue(property: PrintableProperty): Partial<Property> {
    return property.property || property;
  }

  getPropertyField(property: PrintableProperty, field: keyof Property): string {
    const value = this.propertyValue(property)[field];
    return this.display(value);
  }

  amountInWords(value: unknown): string {
    if (value === null || value === undefined || value === '') return '—';
    return numberToWords(value as string | number | null | undefined);
  }

  display(value: unknown): string {
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  money(value: unknown): string {
    return `${this.agreement?.currency_code || this.branch?.currency_code || 'AED'} ${this.display(value)}`;
  }

  formatPaymentMode(mode?: string | null): string {
    return this.formatStatus(mode || '—');
  }

  formatStatus(status?: string | null): string {
    return this.display(status)
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
}
