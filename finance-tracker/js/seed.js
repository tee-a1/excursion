// Optional sample data so a first-time visitor can see how the app behaves
// before entering their own numbers. Only applied when the user asks for it.
import { addMonths } from "./utils.js";

export function buildSampleState(currentMonth) {
  const prevMonth = addMonths(currentMonth, -1);
  const twoBack = addMonths(currentMonth, -2);

  const acc = {
    current: "acc_current",
    savings: "acc_savings",
    creditcard: "acc_creditcard",
    investment: "acc_investment",
    pension: "acc_pension",
    studentloan: "acc_studentloan",
  };

  const grp = { professional: "grp_professional", health: "grp_health", home: "grp_home", lifestyle: "grp_lifestyle" };

  const cat = {
    commute: "cat_commute",
    lunch: "cat_lunch",
    gym: "cat_gym",
    supplements: "cat_supplements",
    groceries: "cat_groceries",
    billsutilities: "cat_bills",
    diningout: "cat_dining",
  };

  const d = (m, day) => `${m}-${String(day).padStart(2, "0")}`;

  return {
    version: 1,
    settings: { currency: "GBP" },
    accounts: [
      { id: acc.current, name: "Everyday Current Account", type: "current", kind: "asset", onBudget: true, startingBalance: 1500, startingDate: d(twoBack, 1), note: "", archived: false },
      { id: acc.savings, name: "Emergency Savings", type: "savings", kind: "asset", onBudget: false, startingBalance: 6000, startingDate: d(twoBack, 1), note: "", archived: false },
      { id: acc.creditcard, name: "Visa Credit Card", type: "credit_card", kind: "liability", onBudget: true, startingBalance: 0, startingDate: d(twoBack, 1), note: "", archived: false },
      { id: acc.investment, name: "Stocks & Shares ISA", type: "investment", kind: "asset", onBudget: false, startingBalance: 12500, startingDate: d(twoBack, 1), note: "", archived: false },
      { id: acc.pension, name: "Workplace Pension", type: "pension", kind: "asset", onBudget: false, startingBalance: 34000, startingDate: d(twoBack, 1), note: "", archived: false },
      { id: acc.studentloan, name: "Student Loan (Plan 2)", type: "loan", kind: "liability", onBudget: false, startingBalance: -18500, startingDate: d(twoBack, 1), note: "", archived: false, excludeFromPrimaryNetWorth: true },
    ],
    categoryGroups: [
      { id: grp.professional, name: "Professional", order: 0 },
      { id: grp.health, name: "Health", order: 1 },
      { id: grp.home, name: "Home", order: 2 },
      { id: grp.lifestyle, name: "Lifestyle", order: 3 },
    ],
    categories: [
      { id: cat.commute, groupId: grp.professional, name: "Commute", order: 0 },
      { id: cat.lunch, groupId: grp.professional, name: "Lunch", order: 1 },
      { id: cat.gym, groupId: grp.health, name: "Gym", order: 0 },
      { id: cat.supplements, groupId: grp.health, name: "Supplements", order: 1 },
      { id: cat.groceries, groupId: grp.home, name: "Groceries", order: 0 },
      { id: cat.billsutilities, groupId: grp.home, name: "Bills & Utilities", order: 1 },
      { id: cat.diningout, groupId: grp.lifestyle, name: "Dining Out", order: 0 },
    ],
    categoryMonths: {
      [cat.commute]: { [twoBack]: { assigned: 120 }, [prevMonth]: { assigned: 120 }, [currentMonth]: { assigned: 120 } },
      [cat.lunch]: { [twoBack]: { assigned: 80 }, [prevMonth]: { assigned: 80 }, [currentMonth]: { assigned: 80 } },
      [cat.gym]: { [twoBack]: { assigned: 35 }, [prevMonth]: { assigned: 35 }, [currentMonth]: { assigned: 35 } },
      [cat.supplements]: { [twoBack]: { assigned: 25 }, [prevMonth]: { assigned: 25 }, [currentMonth]: { assigned: 25 } },
      [cat.groceries]: { [twoBack]: { assigned: 300 }, [prevMonth]: { assigned: 300 }, [currentMonth]: { assigned: 300 } },
      [cat.billsutilities]: { [twoBack]: { assigned: 180 }, [prevMonth]: { assigned: 180 }, [currentMonth]: { assigned: 180 } },
      [cat.diningout]: { [twoBack]: { assigned: 60 }, [prevMonth]: { assigned: 60 }, [currentMonth]: { assigned: 60 } },
    },
    transactions: [
      { id: "t1", date: d(twoBack, 1), accountId: acc.current, type: "inflow", amount: 3200, categoryId: null, payee: "Salary", memo: "", cleared: true },
      { id: "t2", date: d(prevMonth, 1), accountId: acc.current, type: "inflow", amount: 3200, categoryId: null, payee: "Salary", memo: "", cleared: true },
      { id: "t3", date: d(currentMonth, 1), accountId: acc.current, type: "inflow", amount: 3200, categoryId: null, payee: "Salary", memo: "", cleared: true },

      { id: "t4", date: d(twoBack, 3), accountId: acc.current, type: "outflow", amount: 118, categoryId: cat.commute, payee: "TFL", memo: "", cleared: true },
      { id: "t5", date: d(prevMonth, 3), accountId: acc.current, type: "outflow", amount: 122, categoryId: cat.commute, payee: "TFL", memo: "", cleared: true },
      { id: "t6", date: d(currentMonth, 3), accountId: acc.current, type: "outflow", amount: 130, categoryId: cat.commute, payee: "TFL", memo: "over budget this month", cleared: true },

      { id: "t7", date: d(prevMonth, 10), accountId: acc.creditcard, type: "outflow", amount: 42, categoryId: cat.lunch, payee: "Pret", memo: "", cleared: true },
      { id: "t8", date: d(currentMonth, 8), accountId: acc.creditcard, type: "outflow", amount: 35, categoryId: cat.lunch, payee: "Pret", memo: "", cleared: true },
      { id: "t9", date: d(currentMonth, 15), accountId: acc.creditcard, type: "outflow", amount: 40, categoryId: cat.lunch, payee: "Itsu", memo: "", cleared: true },

      { id: "t10", date: d(currentMonth, 2), accountId: acc.current, type: "outflow", amount: 35, categoryId: cat.gym, payee: "PureGym", memo: "", cleared: true },
      { id: "t11", date: d(currentMonth, 5), accountId: acc.creditcard, type: "outflow", amount: 29, categoryId: cat.supplements, payee: "Myprotein", memo: "", cleared: true },

      { id: "t12", date: d(currentMonth, 6), accountId: acc.current, type: "outflow", amount: 95, categoryId: cat.groceries, payee: "Tesco", memo: "", cleared: true },
      { id: "t13", date: d(currentMonth, 13), accountId: acc.current, type: "outflow", amount: 88, categoryId: cat.groceries, payee: "Sainsbury's", memo: "", cleared: true },

      { id: "t14", date: d(currentMonth, 4), accountId: acc.current, type: "outflow", amount: 65, categoryId: cat.billsutilities, payee: "British Gas", memo: "", cleared: true },

      { id: "t15", date: d(currentMonth, 12), accountId: acc.current, type: "transfer", transferAccountId: acc.creditcard, amount: 146, payee: "", memo: "Card payment", cleared: true },
    ],
    scheduled: [
      { id: "s1", name: "Rent", accountId: acc.current, categoryId: null, type: "outflow", amount: 950, frequency: "monthly", nextDate: `${currentMonth}-25` },
      { id: "s2", name: "Phone Bill", accountId: acc.current, categoryId: cat.billsutilities, type: "outflow", amount: 25, frequency: "monthly", nextDate: `${currentMonth}-27` },
      { id: "s3", name: "Gym Membership", accountId: acc.current, categoryId: cat.gym, type: "outflow", amount: 35, frequency: "monthly", nextDate: `${addMonths(currentMonth, 1)}-02` },
    ],
  };
}
