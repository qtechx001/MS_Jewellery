const inrCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const inrCompactCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

const inrAmountFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function numericValue(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function roundCurrency(value) {
  const number = numericValue(value);
  if (number == null) return null;
  return Math.sign(number) * Math.round(Math.abs(number) + Number.EPSILON);
}

export function formatCurrency(value) {
  const number = numericValue(value);
  return number == null ? "—" : inrCurrencyFormatter.format(roundCurrency(number));
}

export function formatCurrencyRounded(value) {
  return formatCurrency(value);
}

export function formatCompactCurrency(value) {
  const number = numericValue(value);
  return number == null ? "—" : inrCompactCurrencyFormatter.format(roundCurrency(number));
}

export function formatAmount(value) {
  const number = numericValue(value);
  return number == null ? "—" : inrAmountFormatter.format(number);
}

const numberWords = [
  "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen"
];

function integerToWords(value) {
  if (value < 20) return numberWords[value];
  if (value < 100) {
    const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    return `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${numberWords[value % 10]}` : ""}`;
  }

  const scales = [
    { value: 10000000, label: "Crore" },
    { value: 100000, label: "Lakh" },
    { value: 1000, label: "Thousand" },
    { value: 100, label: "Hundred" }
  ];
  const scale = scales.find(({ value: scaleValue }) => value >= scaleValue);
  const count = Math.floor(value / scale.value);
  const remainder = value % scale.value;
  return `${integerToWords(count)} ${scale.label}${remainder ? ` ${integerToWords(remainder)}` : ""}`;
}

export function formatCurrencyInWords(value) {
  const number = numericValue(value);
  if (number == null) return "—";

  const absoluteAmount = Math.abs(number);
  let rupees = Math.floor(absoluteAmount);
  let paise = Math.round((absoluteAmount - rupees) * 100);
  if (paise === 100) {
    rupees += 1;
    paise = 0;
  }

  const amountWords = `${number < 0 ? "Minus " : ""}${integerToWords(rupees)} Rupee${rupees === 1 ? "" : "s"}`;
  return `${amountWords}${paise ? ` and ${integerToWords(paise)} Paise` : ""} Only`;
}

const tamilNumberWords = [
  "பூஜ்ஜியம்", "ஒன்று", "இரண்டு", "மூன்று", "நான்கு", "ஐந்து", "ஆறு", "ஏழு", "எட்டு", "ஒன்பது",
  "பத்து", "பதினொன்று", "பன்னிரண்டு", "பதின்மூன்று", "பதினான்கு", "பதினைந்து",
  "பதினாறு", "பதினேழு", "பதினெட்டு", "பத்தொன்பது"
];

function integerToTamilWords(value) {
  if (value < 20) return tamilNumberWords[value];

  if (value < 100) {
    const tens = [
      "", "", "இருபது", "முப்பது", "நாற்பது", "ஐம்பது",
      "அறுபது", "எழுபது", "எண்பது", "தொண்ணூறு"
    ];
    const tensWithUnit = [
      "", "", "இருபத்து", "முப்பத்து", "நாற்பத்து", "ஐம்பத்து",
      "அறுபத்து", "எழுபத்து", "எண்பத்து", "தொண்ணூற்று"
    ];
    const tensDigit = Math.floor(value / 10);
    return value % 10
      ? `${tensWithUnit[tensDigit]} ${tamilNumberWords[value % 10]}`
      : tens[tensDigit];
  }

  const scales = [
    { value: 10000000, label: "கோடி" },
    { value: 100000, label: "லட்சம்" },
    { value: 1000, label: "ஆயிரம்" },
    { value: 100, label: "நூறு" }
  ];
  const scale = scales.find(({ value: scaleValue }) => value >= scaleValue);
  const count = Math.floor(value / scale.value);
  const remainder = value % scale.value;
  if (scale.value === 100) {
    const hundreds = [
      "", "நூறு", "இருநூறு", "முந்நூறு", "நானூறு",
      "ஐந்நூறு", "அறுநூறு", "எழுநூறு", "எண்ணூறு", "ஒன்பது நூறு"
    ];
    const hundredsWithRemainder = [
      "", "நூற்று", "இருநூற்று", "முந்நூற்று", "நானூற்று",
      "ஐந்நூற்று", "அறுநூற்று", "எழுநூற்று", "எண்ணூற்று", "ஒன்பது நூற்று"
    ];
    const hundredWords = remainder ? hundredsWithRemainder[count] : hundreds[count];
    return `${hundredWords}${remainder ? ` ${integerToTamilWords(remainder)}` : ""}`;
  }

  const countWords = count === 1 && scale.value !== 1000 ? "ஒரு" : integerToTamilWords(count);
  return `${countWords} ${scale.label}${remainder ? ` ${integerToTamilWords(remainder)}` : ""}`;
}

export function formatCurrencyInTamilWords(value) {
  const number = numericValue(value);
  if (number == null) return "—";

  const absoluteAmount = Math.abs(number);
  let rupees = Math.floor(absoluteAmount);
  let paise = Math.round((absoluteAmount - rupees) * 100);
  if (paise === 100) {
    rupees += 1;
    paise = 0;
  }

  const rupeeWords = rupees === 1 ? "ஒரு" : integerToTamilWords(rupees);
  const paiseWords = paise === 1 ? "ஒரு" : integerToTamilWords(paise);
  const amountWords = `${number < 0 ? "கழித்தல் " : ""}${rupeeWords} ரூபாய்`;
  return `${amountWords}${paise ? ` மற்றும் ${paiseWords} காசு` : ""} மட்டும்`;
}
