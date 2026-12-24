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
}
