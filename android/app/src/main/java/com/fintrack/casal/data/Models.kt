package com.fintrack.casal.data

import kotlinx.serialization.Serializable

/*
 * Espelho dos tipos de shared/types.ts. Valores em reais (Double), datas "AAAA-MM-DD", meses "AAAA-MM".
 * Pessoas: "USER" | "SPOUSE"; titular de receita também pode ser "JOINT".
 */

@Serializable
data class CoupleSettings(
    val userName: String = "Kassia",
    val spouseName: String = "Micaela",
    val userSharePercent: Int = 50,
    val datingDay: Int = 16,
    val weddingDay: Int = 29,
    val weddingMonth: Int = 7,
    val weddingYear: Int? = null,
)

@Serializable
data class BenefitWallet(
    val id: String,
    val owner: String,
    val kind: String,
    val name: String = "",
    val monthlyCredit: Double = 0.0,
    val creditDay: Int = 1,
    val startMonth: String,
    val endMonth: String? = null,
)

@Serializable
data class BenefitSummary(
    val wallet: BenefitWallet,
    val credited: Double = 0.0,
    val spent: Double = 0.0,
    val balance: Double = 0.0,
    val balanceAsOf: String = "",
)

@Serializable
data class MonthSummary(
    val month: String,
    val incomeExpected: Double = 0.0,
    val incomeReceived: Double = 0.0,
    val fixedTotal: Double = 0.0,
    val fixedPaid: Double = 0.0,
    val fixedPending: Double = 0.0,
    val fixedCount: Int = 0,
    val fixedPaidCount: Int = 0,
    val cardsTotal: Double = 0.0,
    val installmentsCount: Int = 0,
    val variableExpenses: Double = 0.0,
    val freeBalance: Double = 0.0,
    val projectedBalance: Double = 0.0,
    val commitmentRate: Double = 0.0,
    val benefits: List<BenefitSummary> = emptyList(),
)

@Serializable
data class StatementRef(
    val type: String,
    val id: String? = null,
    val walletId: String? = null,
    val recurring: Boolean? = null,
    val projected: Boolean? = null,
)

@Serializable
data class StatementEntry(
    val key: String,
    val kind: String,
    val description: String,
    val detail: String = "",
    val amount: Double,
    val sign: Int,
    val date: String,
    val category: String,
    val person: String,
    val shared: Boolean = false,
    val tags: List<String> = emptyList(),
    val ref: StatementRef,
    val pending: Boolean = false,
)

@Serializable
data class CategorySlice(val id: String, val name: String, val value: Double, val color: String, val share: Double)

@Serializable
data class DailyFlowPoint(val day: Int, val label: String, val income: Double, val expense: Double)

@Serializable
data class FixedOccurrence(
    val id: String,
    val name: String,
    val amount: Double,
    val dueDay: Int,
    val category: String,
    val autoRenew: Boolean = true,
    val status: String,
    val month: String,
    val dueDate: String,
    val alert: String = "none",
    val daysUntilDue: Int = 0,
    val paidBy: String,
    val shared: Boolean = false,
)

@Serializable
data class CreditCard(
    val id: String,
    val name: String,
    val last4Digits: String,
    val brand: String,
    val colorGradient: String,
    val limitTotal: Double,
    val closingDay: Int,
    val dueDay: Int,
    val owner: String,
    val limitAvailable: Double = 0.0,
)

@Serializable
data class CardExpense(
    val id: String,
    val cardId: String,
    val description: String,
    val amountTotal: Double,
    val installmentsCount: Int,
    val currentInstallment: Int = 1,
    val installmentValue: Double = 0.0,
    val purchaseDate: String,
    val category: String,
    val shared: Boolean = false,
    val firstDueMonth: String = "",
)

@Serializable
data class InstallmentOccurrence(
    val installmentId: String,
    val expense: CardExpense,
    val installmentNumber: Int,
    val amount: Double,
    val dueDate: String,
)

@Serializable
data class CardInvoice(
    val card: CreditCard,
    val month: String,
    val closingDate: String,
    val dueDate: String,
    val status: String,
    val items: List<InstallmentOccurrence> = emptyList(),
    val total: Double = 0.0,
)

@Serializable
data class CardInstallment(val id: String, val expenseId: String, val number: Int, val amount: Double, val dueMonth: String)

@Serializable
data class IncomeOccurrence(
    val id: String,
    val sourceId: String,
    val description: String,
    val amount: Double,
    val kind: String,
    val owner: String,
    val category: String,
    val date: String,
    val isRecurring: Boolean = false,
    val nfNumber: String? = null,
    val month: String,
    val received: Boolean = false,
    val payslipId: String? = null,
    val projected: Boolean = false,
)

@Serializable
data class BenefitTransaction(
    val id: String,
    val walletId: String,
    val kind: String,
    val amount: Double,
    val date: String,
    val description: String,
    val category: String,
)

@Serializable
data class PayslipItem(
    val code: String = "",
    val description: String,
    val type: String,
    val amount: Double,
    val quantity: Double? = null,
)

@Serializable
data class PayslipTotals(val earnings: Double = 0.0, val deductions: Double = 0.0, val net: Double = 0.0)

@Serializable
data class Payslip(
    val id: String = "",
    val owner: String = "USER",
    val employer: String = "",
    val role: String = "",
    val competence: String,
    val paymentDate: String,
    val baseSalary: Double = 0.0,
    val fgtsBase: Double = 0.0,
    val fgtsMonth: Double = 0.0,
    val irrfBase: Double = 0.0,
    val projectForward: Boolean = true,
    val notes: String? = null,
    val items: List<PayslipItem> = emptyList(),
    val totals: PayslipTotals = PayslipTotals(),
)

@Serializable
data class SettlementLine(
    val person: String,
    val income: Double = 0.0,
    val sharedPaid: Double = 0.0,
    val position: Double = 0.0,
    val target: Double = 0.0,
    val difference: Double = 0.0,
)

@Serializable
data class SharedBreakdown(val fixed: Double = 0.0, val cards: Double = 0.0, val variable: Double = 0.0)

@Serializable
data class Transfer(val from: String, val to: String, val amount: Double)

@Serializable
data class MonthlySettlement(
    val id: String,
    val month: String,
    val fromPerson: String,
    val toPerson: String,
    val amount: Double,
    val settledAt: String,
    val note: String? = null,
)

@Serializable
data class SettlementSummary(
    val month: String,
    val totalIncome: Double = 0.0,
    val jointIncome: Double = 0.0,
    val totalShared: Double = 0.0,
    val sharedBreakdown: SharedBreakdown = SharedBreakdown(),
    val surplus: Double = 0.0,
    val userSharePercent: Int = 50,
    val lines: Map<String, SettlementLine> = emptyMap(),
    val transfer: Transfer? = null,
    val recorded: MonthlySettlement? = null,
    val recordedOutdated: Boolean = false,
)

@Serializable
data class Season(val id: String, val label: String)

@Serializable
data class Occasion(val id: String, val title: String, val years: Int? = null)

@Serializable
data class OliverMetrics(
    val monthsWithData: Int = 0,
    val avgIncome: Double = 0.0,
    val avgExpenses: Double = 0.0,
    val cumulative: Double = 0.0,
    val currentNet: Double = 0.0,
    val trend: String = "flat",
)

@Serializable
data class OliverState(
    val date: String = "",
    val mood: String = "curious",
    val outfit: String = "none",
    val season: Season? = null,
    val occasion: Occasion? = null,
    val headline: String = "",
    val message: String = "",
    val reasons: List<String> = emptyList(),
    val metrics: OliverMetrics = OliverMetrics(),
)

/** Resposta de GET /api/dashboard?month=&scope= — o mês inteiro já calculado pelo servidor. */
@Serializable
data class Dashboard(
    val month: String,
    val scope: String,
    val today: String,
    val settings: CoupleSettings = CoupleSettings(),
    val summary: MonthSummary,
    val statement: List<StatementEntry> = emptyList(),
    val categories: List<CategorySlice> = emptyList(),
    val dailyFlow: List<DailyFlowPoint> = emptyList(),
    val fixed: List<FixedOccurrence> = emptyList(),
    val cards: List<CreditCard> = emptyList(),
    val invoices: List<CardInvoice> = emptyList(),
    val incomes: List<IncomeOccurrence> = emptyList(),
    val wallets: List<BenefitSummary> = emptyList(),
    val benefitTransactions: List<BenefitTransaction> = emptyList(),
    val payslips: List<Payslip> = emptyList(),
    val settlement: SettlementSummary,
    val settlements: List<MonthlySettlement> = emptyList(),
    val oliver: OliverState = OliverState(),
)

/* ------------------------------- Login do app ------------------------------- */

@Serializable
data class LoginRequest(val email: String, val password: String)

/** Conta que entrou: a pessoa (USER ou SPOUSE) define quem paga por padrão neste celular. */
@Serializable
data class SessionUser(val email: String = "", val person: String = "USER", val name: String = "")

@Serializable
data class LoginResponse(val token: String, val user: SessionUser = SessionUser())

@Serializable
data class ParsedPayslip(val draft: Payslip, val warnings: List<String> = emptyList())

@Serializable
data class CardExpenseSaved(val expense: CardExpense, val installments: List<CardInstallment> = emptyList())

@Serializable
data class InstallmentRemoved(val removed: Boolean = true, val id: String = "", val expenseRemoved: Boolean = false)

/* ----------------------------- Entradas (POST/PUT) ----------------------------- */

@Serializable
data class TransactionInput(
    val description: String,
    val amount: Double,
    val type: String = "expense",
    val paymentMethod: String,
    val date: String,
    val category: String,
    val paidBy: String,
    val shared: Boolean,
)

@Serializable
data class IncomeInput(
    val description: String,
    val amount: Double,
    val kind: String,
    val owner: String,
    val category: String,
    val date: String,
    val isRecurring: Boolean,
    val nfNumber: String? = null,
    val issueDate: String? = null,
)

@Serializable
data class FixedExpenseInput(
    val name: String,
    val amount: Double,
    val dueDay: Int,
    val category: String,
    val autoRenew: Boolean,
    val paidBy: String,
    val shared: Boolean,
    val startMonth: String,
    val paidThisMonth: Boolean = false,
)

@Serializable
data class CardInput(
    val name: String,
    val last4Digits: String,
    val brand: String,
    val colorGradient: String,
    val limitTotal: Double,
    val closingDay: Int,
    val dueDay: Int,
    val owner: String,
)

@Serializable
data class CardExpenseInput(
    val cardId: String,
    val description: String,
    val amountTotal: Double,
    val installmentsCount: Int,
    val currentInstallment: Int = 1,
    val purchaseDate: String,
    val category: String,
    val shared: Boolean,
    val firstDueMonth: String? = null,
)

@Serializable
data class WalletInput(
    val owner: String,
    val kind: String,
    val name: String,
    val monthlyCredit: Double,
    val creditDay: Int,
    val startMonth: String,
)

@Serializable
data class BenefitTxInput(
    val walletId: String,
    val kind: String,
    val amount: Double,
    val date: String,
    val description: String,
    val category: String,
)

@Serializable
data class PayslipInput(
    val owner: String,
    val employer: String,
    val role: String,
    val competence: String,
    val paymentDate: String,
    val baseSalary: Double,
    val fgtsBase: Double,
    val fgtsMonth: Double,
    val irrfBase: Double,
    val projectForward: Boolean,
    val notes: String? = null,
    val items: List<PayslipItem>,
)

@Serializable
data class SettlementInput(val month: String, val fromPerson: String, val toPerson: String, val amount: Double, val note: String? = null)

@Serializable
data class PaidPatch(val paid: Boolean)

@Serializable
data class AmountPatch(val amount: Double)

@Serializable
data class ParseRequest(val text: String)
