// Supabase setup
const supabaseUrl = "https://bgfwwhivzgzzchhkgkqr.supabase.co";
const supabaseKey = "sb_publishable_8YLsit4SKIqzKowkIBLitw_QN3D4RxK";
const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

// ચોક્કસ 2 દશાંશ સ્થળ સુધી રાઉન્ડ કરવાનું હેલ્પર ફંક્શન
function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

const btnNew = document.getElementById("btn-new");
const btnInProgress = document.getElementById("btn-in-progress");
const newTradeForm = document.getElementById("new-trade-form");
const inProgressSection = document.getElementById("in-progress-section");
const completeTradeForm = document.getElementById("complete-trade-form");

const firstPriceInput = document.getElementById("first_price");
const firstQtyInput = document.getElementById("first_qty");

btnNew.addEventListener("click", () => {
  newTradeForm.style.display = "block";
  inProgressSection.style.display = "none";
});

// Save New Entry (Always BUY)
document.getElementById("save-new-btn").addEventListener("click", async () => {
  const date = document.getElementById("first_date").value;
  const stock_name = document.getElementById("stock_name").value.trim().toUpperCase();
  const price = round2(parseFloat(firstPriceInput.value));
  const qty = parseFloat(firstQtyInput.value);

  if (!date || !stock_name || isNaN(price) || isNaN(qty)) {
    alert("કૃપા કરીને બધી જરૂરી વિગતો ભરો!");
    return;
  }

  const amount = round2(price * qty);
  const payload = {
    date: date,
    stock_name: stock_name,
    buy_price: price,
    buy_qty: qty,
    buy_amount: amount
  };

  const { error } = await supabaseClient.from("task_nse").insert([payload]);

  if (error) {
    alert("ડેટા સેવ કરવામાં એરર આવી: " + error.message);
  } else {
    alert("નવો BUY ટ્રેડ સફળતાપૂર્વક સેવ થઈ ગયો!");
    document.getElementById("stock_name").value = "";
    firstPriceInput.value = "";
    firstQtyInput.value = "";
  }
});

const secondPriceInput = document.getElementById("second_price");
const secondQtyInput = document.getElementById("second_qty");

btnInProgress.addEventListener("click", async () => {
  newTradeForm.style.display = "none";
  inProgressSection.style.display = "block";
  completeTradeForm.style.display = "none";

  const pendingList = document.getElementById("pending-list");
  pendingList.innerHTML = "ડેટા લોડ થઈ રહ્યો છે...";

  const { data, error } = await supabaseClient
    .from("task_nse")
    .select("*")
    .or("buy_price.is.null,sell_price.is.null")
    .order("sr_no", { ascending: false });

  if (error) {
    pendingList.innerHTML = "એરર: " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    pendingList.innerHTML = "<p>કોઈ In Progress ટ્રેડ બાકી નથી.</p>";
    return;
  }

  pendingList.innerHTML = "";
  data.forEach((item) => {
    const isBuyDone = item.buy_price !== null;
    const doneSide = isBuyDone ? "BUY" : "SELL";
    const missingSide = isBuyDone ? "SELL" : "BUY";
    const donePrice = isBuyDone ? item.buy_price : item.sell_price;
    const doneQty = isBuyDone ? item.buy_qty : item.sell_qty;

    const div = document.createElement("div");
    div.className = "pending-item";
    div.innerHTML = `<strong>${item.stock_name}</strong> — [${doneSide}] Qty: ${doneQty} | Price: ₹${Number(donePrice).toFixed(2)}`;

    div.addEventListener("click", () => {
      completeTradeForm.style.display = "block";
      document.getElementById("selected-stock-title").innerText = `Complete ${missingSide} Entry: ${item.stock_name} ([${doneSide}] Qty: ${doneQty} @ ₹${Number(donePrice).toFixed(2)})`;
      document.getElementById("lbl_second_price").innerText = `${missingSide} Price (₹):`;
      document.getElementById("lbl_second_qty").innerText = `${missingSide} Quantity (Qty):`;

      document.getElementById("selected_sr_no").value = item.sr_no;
      document.getElementById("missing_side").value = missingSide;
      document.getElementById("hidden_existing_amount").value = isBuyDone ? item.buy_amount : item.sell_amount;
      secondQtyInput.value = doneQty;
      secondPriceInput.value = "";
    });

    pendingList.appendChild(div);
  });
});

document.getElementById("update-complete-btn").addEventListener("click", async () => {
  const sr_no = document.getElementById("selected_sr_no").value;
  const missingSide = document.getElementById("missing_side").value || "SELL";
  const existingAmount = round2(parseFloat(document.getElementById("hidden_existing_amount").value));

  const secondPrice = round2(parseFloat(secondPriceInput.value));
  const secondQty = parseFloat(secondQtyInput.value);

  if (isNaN(secondPrice) || isNaN(secondQty)) {
    alert("કૃપા કરીને Price અને Qty દાખલ કરો!");
    return;
  }

  const secondAmount = round2(secondPrice * secondQty);
  const buy_amount = missingSide === "BUY" ? secondAmount : existingAmount;
  const sell_amount = missingSide === "SELL" ? secondAmount : existingAmount;

  const total_trn_amount = round2(buy_amount + sell_amount);
  const gross_profit_loss = round2(sell_amount - buy_amount);
  const net_profit_loss = gross_profit_loss;

  const updatePayload = {
    buy_amount: buy_amount,
    sell_amount: sell_amount,
    total_trn_amount: total_trn_amount,
    gross_profit_loss: gross_profit_loss,
    net_profit_loss: net_profit_loss
  };

  if (missingSide === "SELL") {
    updatePayload.sell_price = secondPrice;
    updatePayload.sell_qty = secondQty;
  } else {
    updatePayload.buy_price = secondPrice;
    updatePayload.buy_qty = secondQty;
  }

  const { error } = await supabaseClient
    .from("task_nse")
    .update(updatePayload)
    .eq("sr_no", sr_no);

  if (error) {
    alert("અપડેટ કરવામાં એરર આવી: " + error.message);
  } else {
    alert(`ટ્રેડ પૂર્ણ થયો!\nProfit/Loss: ₹${net_profit_loss.toFixed(2)}`);
    secondPriceInput.value = "";
    btnInProgress.click();
  }
});
