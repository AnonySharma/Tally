package expo.modules.tallycapture

import org.junit.Assert.*
import org.junit.Test

class ParserTest {
  private val gpay = "com.google.android.apps.nbu.paisa.user"
  private fun p(pkg: String, title: String, text: String) = Parser.parse(pkg, title, text, 0L)

  @Test fun gpayPaid() {
    val t = p(gpay, "Paid ₹120.00", "to Chai Point")!!
    assertEquals(120.0, t.amount, 0.0); assertEquals("Chai Point", t.merchant); assertEquals("GPay", t.app)
  }
  @Test fun phonepeVpa() {
    val t = p("com.phonepe.app", "Payment successful", "Sent ₹1,250 to zepto@ybl")!!
    assertEquals(1250.0, t.amount, 0.0); assertEquals("zepto@ybl", t.merchant)
  }
  @Test fun superMoneyByPackage() {
    assertEquals("super.money", p("money.super.payments", "Paid ₹45", "to Local Kirana")!!.app)
  }
  @Test fun superMoneyByText() {
    assertEquals("super.money", p("x.y", "super.money", "UPI: You paid ₹45 to Local Kirana")!!.app)
  }
  @Test fun bankSmsWithRef() {
    val t = p("com.google.android.apps.messaging", "HDFC", "Rs.250.00 debited from A/c XX1234 on 12-05-26 to VPA abc@okhdfc (UPI Ref 412345678901).")!!
    assertEquals(250.0, t.amount, 0.0); assertEquals("abc@okhdfc", t.merchant); assertEquals("412345678901", t.ref)
  }
  @Test fun cardSpend() {
    val t = p("com.google.android.apps.messaging", "Alert", "INR 1,250.00 spent on HDFC Bank Credit Card XX4321 at AMAZON on 12-05-2026.")!!
    assertEquals(1250.0, t.amount, 0.0); assertEquals("AMAZON", t.merchant)
  }
  @Test fun creditsAreIgnored() {
    assertNull(p("com.phonepe.app", "Received ₹500", "from Ravi Kumar"))
    assertNull(p("com.phonepe.app", "Money received", "Rs 500 credited to your account"))
  }
  @Test fun noiseIsIgnored() {
    for (s in listOf("Your OTP is 123456 for ₹500", "Ravi requested ₹200 from you", "Payment of ₹100 failed", "Get ₹100 cashback now!"))
      assertNull(s, p(gpay, "", s))
  }
  @Test fun randomAppNeedsBankContext() {
    assertNull(p("com.zomato.android", "Order placed", "You paid ₹300 for your order"))
    assertNotNull(p("com.zomato.android", "Order placed", "Rs 300 debited from your account for your order"))
  }

  @Test fun paidYouIsACredit() {
    assertNull(p(gpay, "Ravi paid you ₹200", "Money added to your account"))
    assertNull(p("com.phonepe.app", "Ravi sent you ₹200", ""))
  }
  @Test fun lateRefundIsNotADebit() {
    assertNull(p("com.google.android.apps.messaging", "HDFC", "Refund of Rs 300 for payment debited from A/c XX1234 has been initiated."))
  }
  @Test fun promoAndReminderAreIgnored() {
    assertNull(p(gpay, "Cashback", "You earned ₹50 cashback on your payment of ₹500"))
    assertNull(p("com.google.android.apps.messaging", "Card", "Bill payment of Rs 1,200 on your card XX4321 is due on 12-05."))
  }
  @Test fun paymentCarryingAnOfferIsKept() {
    val t = p(gpay, "Paid ₹300", "to Chai Point. You earned ₹5 cashback!")!!
    assertEquals(300.0, t.amount, 0.0); assertEquals("Chai Point", t.merchant)
  }
  @Test fun autopayNoticeIsNotTheDebit() {
    assertNull(p("com.google.android.apps.messaging", "SBI", "Rs 499 will be debited from your account XX1234 on 12-05 for Netflix AutoPay."))
    assertNotNull(p("com.google.android.apps.messaging", "SBI", "Rs 499 debited from your account XX1234 for Netflix AutoPay. UPI Ref 412345678901"))
  }
  @Test fun chatAppsAreNotPayments() {
    Parser.dynamic = mapOf("com.whatsapp" to "WhatsApp", "in.new.upi" to "NewPay")
    try {
      assertNull(p("com.whatsapp", "Ravi", "I paid ₹500 to the venue for tickets"))
      assertNotNull(p("in.new.upi", "Paid ₹90", "to Local Kirana"))
      assertNull(p("in.new.upi", "Hello", "You paid ₹90 for a coffee"))
    } finally { Parser.dynamic = emptyMap() }
  }
  @Test fun amountWithoutCurrencyMarker() {
    val t = p("com.google.android.apps.messaging", "SBI", "Dear UPI user A/C X1234 debited by 500.0 on date 12May26 trf to Local Kirana Refno 412345678901")!!
    assertEquals(500.0, t.amount, 0.0)
  }
  @Test fun smsMentioningAnAppIsStillBank() {
    val t = p("com.google.android.apps.messaging", "HDFC", "Rs.80 debited from A/c XX1234 to VPA shop@okhdfc via Google Pay")!!
    assertEquals("Bank", t.app)
  }
  @Test fun phoneNumberIsNotAMerchant() {
    val t = p("com.google.android.apps.messaging", "Alert", "Rs.120 debited from A/c XX1234. To block UPI SMS BLOCK 1234 to 9215676766")!!
    assertNotEquals("9215676766", t.merchant)
  }

  private fun row(app: String, amount: Double, ts: Long, ref: String? = null) =
    org.json.JSONObject().put("source", "notif").put("app", app).put("amount", amount).put("ts", ts).apply { if (ref != null) put("ref", ref) }
  private fun dup(existing: org.json.JSONObject, n: Parsed) = Store.isDuplicate(org.json.JSONArray().put(existing), n)

  @Test fun sameRefIsOnePayment() {
    assertTrue(dup(row("GPay", 80.0, 0, "412345678901"), Parsed(80.0, "x", "Bank", "412345678901", 20 * 60_000L)))
  }
  @Test fun differentRefsAreTwoPayments() {
    assertFalse(dup(row("GPay", 10.0, 0, "412345678901"), Parsed(10.0, "x", "Bank", "412345678902", 60_000L)))
  }
  @Test fun twoChaiPaymentsInARowAreKept() {
    assertFalse(dup(row("GPay", 10.0, 0), Parsed(10.0, "Chai", "GPay", null, 90_000L)))
  }
  @Test fun lateBankAlertMatchesTheAppAlert() {
    assertTrue(dup(row("GPay", 250.0, 0), Parsed(250.0, "x", "Bank", null, 20 * 60_000L)))
  }
  @Test fun twoDifferentUpiAppsSameAmountAreTwoPayments() {
    assertFalse(dup(row("GPay", 10.0, 0), Parsed(10.0, "x", "PhonePe", null, 60_000L)))
  }
}
