export const MESSAGE_TEMPLATES = [
  {
    id: "initial",
    label: "Initial document request",
    body: {
      English:
        "Dear {{client}},\n\nWe are preparing your {{service}} for tax year {{tax_year}}. To move ahead, please share the following documents:\n\n{{items}}\n\nYou can reply here with the documents, or use the document request link our office shared with you.\n\nKindly send them by {{due}}.\n\nRegards,\n{{firm}}",
      "Roman Urdu":
        "Assalam-o-Alaikum {{client}},\n\nHum aap ka {{service}} (tax year {{tax_year}}) tayyar kar rahe hain. Baraye meharbani ye documents bhej dein:\n\n{{items}}\n\nAap yahan reply kar sakte hain ya humari office ke bheje gaye document link se upload kar dein.\n\nMeharbani farma kar {{due}} tak bhej dein.\n\nShukriya,\n{{firm}}",
      Urdu: "محترم {{client}}،\n\nہم آپ کا {{service}} (ٹیکس سال {{tax_year}}) تیار کر رہے ہیں۔ براہِ کرم درج ذیل دستاویزات فراہم کریں:\n\n{{items}}\n\nآپ یہاں جواب دے سکتے ہیں یا ہمارے دفتر کے بھیجے گئے لنک سے اپ لوڈ کر سکتے ہیں۔\n\nبراہِ کرم {{due}} تک ارسال کریں۔\n\nشکریہ،\n{{firm}}",
    },
  },
  {
    id: "missing",
    label: "Missing document reminder",
    body: {
      English:
        "Dear {{client}},\n\nA quick reminder that the following items for your {{service}} are still awaited:\n\n{{items}}\n\nPlease share them at your earliest so we can meet the {{due}} deadline.\n\nRegards,\n{{firm}}",
      "Roman Urdu":
        "Assalam-o-Alaikum {{client}},\n\nYaad dehani: aap ke {{service}} ke liye ye cheezein ab tak nahi milin:\n\n{{items}}\n\nBaraye meharbani jald bhej dein taake {{due}} ki deadline meet ho sake.\n\nShukriya,\n{{firm}}",
      Urdu: "محترم {{client}}،\n\nیاد دہانی: آپ کے {{service}} کے لیے درج ذیل دستاویزات اب تک موصول نہیں ہوئیں:\n\n{{items}}\n\nبراہِ کرم جلد ارسال کریں تاکہ {{due}} کی آخری تاریخ پوری ہو سکے۔\n\nشکریہ،\n{{firm}}",
    },
  },
  {
    id: "clarification",
    label: "Clarification request",
    body: {
      English:
        "Dear {{client}},\n\nThank you for the documents sent for your {{service}}. We need a short clarification before we proceed:\n\n{{items}}\n\nA quick reply will help us keep the case on schedule.\n\nRegards,\n{{firm}}",
      "Roman Urdu":
        "Assalam-o-Alaikum {{client}},\n\nAap ke {{service}} ke documents mil gaye, shukriya. Aage barhne se pehle ek choti wazahat chahiye:\n\n{{items}}\n\nAap ka jawab case ko schedule par rakhne mein madad karega.\n\nShukriya,\n{{firm}}",
      Urdu: "محترم {{client}}،\n\nآپ کے {{service}} کی دستاویزات موصول ہوئیں، شکریہ۔ آگے بڑھنے سے پہلے ایک مختصر وضاحت درکار ہے:\n\n{{items}}\n\nآپ کا جواب کیس کو مقررہ وقت پر رکھنے میں مدد دے گا۔\n\nشکریہ،\n{{firm}}",
    },
  },
  {
    id: "deadline",
    label: "Deadline reminder",
    body: {
      English:
        "Dear {{client}},\n\nA reminder that your {{service}} is scheduled for {{due}}. Please let us know if any information is still pending from your side.\n\nRegards,\n{{firm}}",
      "Roman Urdu":
        "Assalam-o-Alaikum {{client}},\n\nYaad dehani ke aap ka {{service}} {{due}} ko due hai. Agar koi maloomat ab tak pending hai to baraye meharbani batayein.\n\nShukriya,\n{{firm}}",
      Urdu: "محترم {{client}}،\n\nیاد دہانی کہ آپ کا {{service}} {{due}} کو مقرر ہے۔ اگر کوئی معلومات اب تک باقی ہیں تو براہِ کرم اطلاع دیں۔\n\nشکریہ،\n{{firm}}",
    },
  },
  {
    id: "status",
    label: "Case status update",
    body: {
      English:
        "Dear {{client}},\n\nAn update on your {{service}}: the case is now marked as {{status}}. We will contact you again once the next step is ready.\n\nRegards,\n{{firm}}",
      "Roman Urdu":
        "Assalam-o-Alaikum {{client}},\n\nAap ke {{service}} ki update: case ab {{status}} hai. Agla step tayyar hone par hum dobara rabta karenge.\n\nShukriya,\n{{firm}}",
      Urdu: "محترم {{client}}،\n\nآپ کے {{service}} کی تازہ صورتحال: کیس اب {{status}} ہے۔ اگلا مرحلہ تیار ہونے پر ہم دوبارہ رابطہ کریں گے۔\n\nشکریہ،\n{{firm}}",
    },
  },
  {
    id: "replacement",
    label: "Document replacement request",
    body: {
      English:
        "Dear {{client}},\n\nThe following documents shared for your {{service}} need to be replaced:\n\n{{items}}\n\nPlease send clearer or updated copies when convenient.\n\nRegards,\n{{firm}}",
      "Roman Urdu":
        "Assalam-o-Alaikum {{client}},\n\nAap ke {{service}} ke liye diye gaye ye documents dobara chahiye:\n\n{{items}}\n\nBaraye meharbani wazeh ya updated copies bhej dein.\n\nShukriya,\n{{firm}}",
      Urdu: "محرم {{client}}،\n\nآپ کے {{service}} کے لیے دی گئی درج ذیل دستاویزات دوبارہ درکار ہیں:\n\n{{items}}\n\nبراہِ کرم واضح یا اپ ڈیٹ شدہ نقول ارسال کریں۔\n\nشکریہ،\n{{firm}}",
    },
  },
];
