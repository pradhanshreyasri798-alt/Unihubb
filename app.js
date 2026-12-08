// UniHub Frontend Application Logic

// App State
let state = {
  currentUser: {
    id: 'user-demo',
    name: 'Devansh Patel',
    email: 'devansh.patel@campus.edu',
    studentId: '2024CS0892',
    hostel: 'Hostel 5, Room 218',
    verified: true,
    rating: 4.9,
    tradesCompleted: 4
  },
  items: [],
  selectedCategory: 'All',
  selectedCondition: 'All',
  sortBy: 'latest',
  searchQuery: '',
  activeItemForAction: null,
  activeChat: null,
  currentTab: 'purchases'
};

const CATEGORIES = [
  { name: 'All', icon: 'fa-layer-group' },
  { name: 'Textbooks', icon: 'fa-book-open' },
  { name: 'Electronics', icon: 'fa-laptop-code' },
  { name: 'Dorm Life', icon: 'fa-couch' },
  { name: 'Bicycles', icon: 'fa-bicycle' },
  { name: 'Lab & Stationery', icon: 'fa-flask-vial' },
  { name: 'Other', icon: 'fa-tags' }
];

// Demo Users for easy instant switching
const DEMO_USERS = [
  {
    id: 'user-demo',
    name: 'Devansh Patel',
    email: 'devansh.patel@campus.edu',
    studentId: '2024CS0892',
    hostel: 'Hostel 5, Room 218',
    verified: true,
    rating: 4.9,
    tradesCompleted: 4
  },
  {
    id: 'user-1',
    name: 'Aarav Sharma',
    email: 'aarav.s@campus.edu',
    studentId: '2023ME0144',
    hostel: 'Hostel 7, Room 312',
    verified: true,
    rating: 4.9,
    tradesCompleted: 12
  },
  {
    id: 'user-2',
    name: 'Priya Nair',
    email: 'priya.n@campus.edu',
    studentId: '2024EE0220',
    hostel: 'Kalpana Chawla Hall, B-Block',
    verified: true,
    rating: 5.0,
    tradesCompleted: 8
  }
];

// Toast notification helper
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  const icon = type === 'success' ? 'fa-circle-check text-emerald-500' : 'fa-circle-exclamation text-rose-500';
  
  toast.className = `toast bg-white border border-slate-200 text-slate-800 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-semibold animate-in`;
  toast.innerHTML = `
    <i class="fa-solid ${icon} text-base"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Format Currency
function formatInr(num) {
  return '₹' + Number(num).toLocaleString('en-IN');
}

// Calculate discount percentage
function getDiscountPercent(original, current) {
  if (!original || original <= current) return 0;
  return Math.round(((original - current) / original) * 100);
}

// Fetch Items from Backend API
async function fetchItems() {
  try {
    const params = new URLSearchParams();
    if (state.selectedCategory !== 'All') params.append('category', state.selectedCategory);
    if (state.selectedCondition !== 'All') params.append('condition', state.selectedCondition);
    if (state.searchQuery.trim()) params.append('search', state.searchQuery.trim());
    if (state.sortBy) params.append('sort', state.sortBy);

    const res = await fetch(`/api/items?${params.toString()}`);
    const data = await res.json();
    if (data.success) {
      state.items = data.items;
      renderItems();
    }
  } catch (err) {
    console.error('Failed to fetch items:', err);
  }
}

// Fetch Campus Stats
async function fetchStats() {
  try {
    const res = await fetch('/api/stats');
    const data = await res.json();
    if (data.success && data.stats) {
      document.getElementById('statsActiveListings').textContent = `${data.stats.activeListings} Active Listings`;
      document.getElementById('statsStudents').textContent = `${data.stats.verifiedStudents} Verified Students`;
      document.getElementById('statsTrades').textContent = `${data.stats.tradesCompleted} Safe Campus Trades`;
      document.getElementById('statsSavingsBadge').innerHTML = `<i class="fa-solid fa-piggy-bank mr-1"></i> ₹${data.stats.totalSavingsInr.toLocaleString('en-IN')} Saved by Students`;
    }
  } catch (e) {
    console.error(e);
  }
}

// Render Category Navigation Pills
function renderCategoryPills() {
  const container = document.getElementById('categoryPillsContainer');
  container.innerHTML = CATEGORIES.map(cat => {
    const isActive = state.selectedCategory === cat.name;
    return `
      <button 
        onclick="selectCategory('${cat.name}')" 
        class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
          isActive 
            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200' 
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
        }"
      >
        <i class="fa-solid ${cat.icon} text-[11px]"></i>
        <span>${cat.name}</span>
      </button>
    `;
  }).join('');
}

function selectCategory(categoryName) {
  state.selectedCategory = categoryName;
  renderCategoryPills();
  fetchItems();
}

// Render Items Grid
function renderItems() {
  const grid = document.getElementById('itemsGrid');
  const empty = document.getElementById('emptyState');
  const countBadge = document.getElementById('itemCountBadge');

  countBadge.textContent = `${state.items.length} item${state.items.length === 1 ? '' : 's'}`;

  if (state.items.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = state.items.map(item => {
    const discount = getDiscountPercent(item.originalPrice, item.price);
    const isOwner = item.sellerId === state.currentUser.id;
    const isSold = item.status === 'sold';
    const isReserved = item.status === 'reserved';

    return `
      <div class="item-card bg-white rounded-3xl border border-slate-200/90 overflow-hidden flex flex-col justify-between group shadow-sm">
        
        <!-- Image & Tags Container -->
        <div class="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer" onclick="openDetailModal('${item.id}')">
          <img 
            src="${item.images[0] || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'}" 
            alt="${item.title}" 
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${isSold ? 'grayscale opacity-75' : ''}"
            loading="lazy"
          >
          
          <!-- Condition & Category Badges -->
          <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span class="bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
              ${item.category}
            </span>
            <span class="bg-indigo-600/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              ${item.condition}
            </span>
          </div>

          <!-- Savings Pill or Sold Pill -->
          <div class="absolute top-3 right-3">
            ${isSold 
              ? `<span class="bg-rose-600 text-white font-extrabold text-[10px] uppercase px-2.5 py-1 rounded-full shadow-md">SOLD</span>`
              : isReserved
              ? `<span class="bg-amber-500 text-white font-extrabold text-[10px] uppercase px-2.5 py-1 rounded-full shadow-md">RESERVED</span>`
              : discount > 0 
              ? `<span class="bg-emerald-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full shadow-md">${discount}% OFF</span>` 
              : ''
            }
          </div>

          <!-- Course Code pill if available -->
          ${item.courseCode ? `
            <div class="absolute bottom-3 left-3 bg-white/90 backdrop-blur-md text-slate-800 text-[10px] font-bold font-mono px-2 py-0.5 rounded-md border border-slate-200 shadow-sm">
              ${item.courseCode}
            </div>
          ` : ''}
        </div>

        <!-- Details Content -->
        <div class="p-5 flex-1 flex flex-col justify-between">
          <div>
            <!-- Price and Savings Row -->
            <div class="flex items-baseline gap-2 mb-1.5">
              <span class="text-xl font-extrabold text-slate-900">${formatInr(item.price)}</span>
              ${item.originalPrice && item.originalPrice > item.price ? `
                <span class="text-xs text-slate-400 line-through font-medium">${formatInr(item.originalPrice)}</span>
              ` : ''}
            </div>

            <!-- Title -->
            <h3 
              class="text-sm font-bold text-slate-900 line-clamp-2 hover:text-indigo-600 cursor-pointer transition-colors leading-snug mb-2" 
              onclick="openDetailModal('${item.id}')"
            >
              ${item.title}
            </h3>

            <!-- Campus Pickup Spot -->
            <div class="text-slate-500 text-[11px] flex items-center gap-1.5 mb-3">
              <i class="fa-solid fa-location-dot text-indigo-500 shrink-0"></i>
              <span class="truncate">${item.location}</span>
            </div>
          </div>

          <!-- Seller Info and Action Row -->
          <div class="pt-3 border-t border-slate-100">
            <div class="flex items-center justify-between text-xs mb-3">
              <div class="flex items-center gap-2">
                <div class="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px]">
                  ${item.sellerName ? item.sellerName.split(' ').map(n=>n[0]).join('') : 'ST'}
                </div>
                <div class="text-[11px]">
                  <span class="font-semibold text-slate-800 block leading-tight truncate max-w-[110px]">${item.sellerName || 'Student'}</span>
                  <span class="text-[10px] text-slate-400">${item.sellerHostel ? item.sellerHostel.split(',')[0] : 'Campus'}</span>
                </div>
              </div>
              <div class="text-[10px] font-bold text-amber-500 flex items-center gap-0.5">
                <i class="fa-solid fa-star text-[9px]"></i> ${item.sellerRating || '5.0'}
              </div>
            </div>

            <!-- Action Buttons -->
            <div class="flex items-center gap-2">
              ${isSold ? `
                <button disabled class="w-full bg-slate-100 text-slate-400 py-2 rounded-xl text-xs font-semibold cursor-not-allowed">
                  Already Sold
                </button>
              ` : isOwner ? `
                <button onclick="markItemSold('${item.id}')" class="flex-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 py-2 rounded-xl text-xs font-bold transition-colors">
                  <i class="fa-solid fa-check mr-1"></i> Mark as Sold
                </button>
                <button onclick="deleteItem('${item.id}')" class="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors" title="Delete listing">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              ` : `
                <button onclick="openCheckoutModal('${item.id}')" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-xl text-xs font-bold transition-all shadow-sm shadow-indigo-100 active:scale-95">
                  <i class="fa-solid fa-bag-shopping mr-1"></i> Buy / Reserve
                </button>
                <button onclick="openChatModal('${item.id}')" class="p-2 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 rounded-xl transition-colors" title="Chat with seller">
                  <i class="fa-solid fa-comments"></i>
                </button>
              `}
            </div>
          </div>
        </div>

      </div>
    `;
  }).join('');
}

// ----------------- ITEM DETAIL MODAL -----------------
async function openDetailModal(itemId) {
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;

  state.activeItemForAction = item;
  const discount = getDiscountPercent(item.originalPrice, item.price);
  const isOwner = item.sellerId === state.currentUser.id;

  const content = document.getElementById('detailModalContent');
  content.innerHTML = `
    <div class="relative aspect-video sm:aspect-[21/9] bg-slate-900">
      <img src="${item.images[0]}" alt="${item.title}" class="w-full h-full object-cover">
      <button onclick="closeDetailModal()" class="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-md transition-colors">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <div class="absolute bottom-4 left-4 flex gap-2">
        <span class="bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">${item.category}</span>
        <span class="bg-white text-slate-900 text-xs font-bold px-3 py-1 rounded-full">${item.condition}</span>
        ${discount > 0 ? `<span class="bg-emerald-500 text-white text-xs font-extrabold px-3 py-1 rounded-full">${discount}% Savings</span>` : ''}
      </div>
    </div>

    <div class="p-6 sm:p-8 space-y-6">
      <div>
        <div class="flex items-baseline gap-3 mb-2">
          <span class="text-3xl font-black text-slate-900">${formatInr(item.price)}</span>
          ${item.originalPrice ? `
            <span class="text-sm text-slate-400 line-through">Retail: ${formatInr(item.originalPrice)}</span>
            <span class="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">You save ${formatInr(item.originalPrice - item.price)}</span>
          ` : ''}
        </div>
        <h2 class="text-xl sm:text-2xl font-black text-slate-900 leading-tight">${item.title}</h2>
        ${item.courseCode ? `<p class="text-xs font-mono font-bold text-indigo-600 mt-1">Course Code: ${item.courseCode}</p>` : ''}
      </div>

      <!-- Description -->
      <div class="bg-slate-50 p-4 rounded-2xl border border-slate-100">
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Item Description</h4>
        <p class="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">${item.description || 'No specific description provided by seller.'}</p>
      </div>

      <!-- Handover & Seller Card -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div class="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
          <span class="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">Verified Student Seller</span>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
              ${item.sellerName ? item.sellerName.split(' ').map(n=>n[0]).join('') : 'ST'}
            </div>
            <div>
              <div class="font-bold text-slate-900">${item.sellerName}</div>
              <div class="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                <i class="fa-solid fa-circle-check text-[10px]"></i> Verified Student ID
              </div>
            </div>
          </div>
          <div class="text-slate-500 text-[11px] pt-1">
            <i class="fa-solid fa-building mr-1 text-slate-400"></i> ${item.sellerHostel || 'Campus Dorm'}
          </div>
        </div>

        <div class="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
          <span class="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">Campus Meetup Location</span>
          <div class="font-bold text-slate-800 flex items-center gap-2">
            <i class="fa-solid fa-location-dot text-indigo-600 text-base"></i>
            <span>${item.location}</span>
          </div>
          <p class="text-[11px] text-slate-500">Pick up directly inside campus grounds with zero shipping charges.</p>
        </div>
      </div>

      <!-- CTA Row -->
      <div class="flex items-center gap-3 pt-2">
        ${item.status === 'sold' ? `
          <button disabled class="w-full bg-slate-100 text-slate-400 py-3 rounded-2xl text-xs font-bold">This item has been sold</button>
        ` : isOwner ? `
          <button onclick="markItemSold('${item.id}'); closeDetailModal();" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-2xl text-xs font-bold">Mark as Sold</button>
        ` : `
          <button onclick="closeDetailModal(); openCheckoutModal('${item.id}');" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 rounded-2xl text-sm font-bold shadow-lg shadow-indigo-200 flex items-center justify-center gap-2">
            <i class="fa-solid fa-bag-shopping"></i> Buy / Reserve Now (${formatInr(item.price)})
          </button>
          <button onclick="closeDetailModal(); openChatModal('${item.id}');" class="px-5 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-sm font-bold flex items-center gap-2">
            <i class="fa-solid fa-comments"></i> Inquire
          </button>
        `}
      </div>
    </div>
  `;

  document.getElementById('detailModal').classList.remove('hidden');
}

function closeDetailModal() {
  document.getElementById('detailModal').classList.add('hidden');
}

// ----------------- CHECKOUT MODAL -----------------
function openCheckoutModal(itemId) {
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;

  state.activeItemForAction = item;
  const body = document.getElementById('checkoutModalBody');

  body.innerHTML = `
    <!-- Item summary card -->
    <div class="flex items-center gap-3.5 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
      <img src="${item.images[0]}" alt="${item.title}" class="w-16 h-16 rounded-xl object-cover shrink-0">
      <div class="flex-1 min-w-0">
        <h4 class="text-xs font-bold text-slate-900 truncate">${item.title}</h4>
        <p class="text-[11px] text-slate-500">Seller: ${item.sellerName} (${item.sellerHostel.split(',')[0]})</p>
        <div class="text-sm font-black text-indigo-700 mt-1">${formatInr(item.price)}</div>
      </div>
    </div>

    <!-- Payment Option Selection -->
    <div>
      <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Select Campus Payment Mode</label>
      <div class="space-y-2.5">
        <label class="flex items-start gap-3 p-3.5 rounded-2xl border border-indigo-500 bg-indigo-50/50 cursor-pointer payment-option-label">
          <input type="radio" name="paymentMethod" value="Online UPI / Card" checked class="mt-1 text-indigo-600 focus:ring-indigo-500">
          <div>
            <div class="text-xs font-bold text-slate-900 flex items-center gap-2">
              <span>Instant Digital Payment (UPI / Card)</span>
              <span class="bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">Instant</span>
            </div>
            <p class="text-[11px] text-slate-500 mt-0.5">Pay securely now via simulated Google Pay, PhonePe, Paytm, or Student Card.</p>
          </div>
        </label>

        <label class="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer payment-option-label">
          <input type="radio" name="paymentMethod" value="Pay on Campus Meetup (Cash/UPI)" class="mt-1 text-indigo-600 focus:ring-indigo-500">
          <div>
            <div class="text-xs font-bold text-slate-900">Pay on Handover (Cash or UPI at Meetup)</div>
            <p class="text-[11px] text-slate-500 mt-0.5">Inspect item physically at the library/hostel first, then pay in person.</p>
          </div>
        </label>
      </div>
    </div>

    <!-- Meetup details -->
    <div class="space-y-3">
      <div>
        <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Campus Meetup Spot</label>
        <select id="checkoutMeetupSpot" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium outline-none bg-white">
          <option value="${item.location}">Seller's Preference: ${item.location}</option>
          <option value="Central Library Plaza (Public)">Central Library Plaza (Safe Public Spot)</option>
          <option value="Academic Block 1 Main Foyer">Academic Block 1 Main Foyer</option>
          <option value="Student Cafeteria (SAC)">Student Cafeteria (SAC)</option>
          <option value="Main Campus Gate Security Booth">Main Campus Gate Security Booth</option>
        </select>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Preferred Handover Time</label>
        <input 
          type="text" 
          id="checkoutMeetupTime" 
          value="Tomorrow between 4:30 PM - 5:30 PM" 
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs outline-none"
        >
      </div>
    </div>

    <!-- Price Breakdown -->
    <div class="bg-slate-50 p-3.5 rounded-2xl text-xs space-y-1.5 border border-slate-100">
      <div class="flex justify-between text-slate-600">
        <span>Item Price</span>
        <span class="font-semibold text-slate-800">${formatInr(item.price)}</span>
      </div>
      <div class="flex justify-between text-slate-600">
        <span>Campus Peer Handover Fee</span>
        <span class="font-bold text-emerald-600">FREE (₹0)</span>
      </div>
      <div class="border-t border-slate-200 pt-2 flex justify-between font-bold text-sm text-slate-900">
        <span>Total Payable</span>
        <span class="text-indigo-700">${formatInr(item.price)}</span>
      </div>
    </div>

    <!-- Confirm Button -->
    <button 
      id="confirmOrderBtn" 
      onclick="submitOrder('${item.id}')" 
      class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-indigo-200 transition-all text-xs flex items-center justify-center gap-2"
    >
      <i class="fa-solid fa-lock text-xs"></i> Confirm & Generate Handover PIN
    </button>
  `;

  document.getElementById('checkoutModal').classList.remove('hidden');
}

function closeCheckoutModal() {
  document.getElementById('checkoutModal').classList.add('hidden');
}

// Submit Order API
async function submitOrder(itemId) {
  const btn = document.getElementById('confirmOrderBtn');
  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> Processing Secure Order...`;

  const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked')?.value || 'Online UPI / Card';
  const meetupLocation = document.getElementById('checkoutMeetupSpot')?.value;
  const meetupTime = document.getElementById('checkoutMeetupTime')?.value;

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId,
        paymentMethod,
        meetupLocation,
        meetupTime,
        buyerId: state.currentUser.id,
        buyerName: state.currentUser.name
      })
    });

    const data = await res.json();
    if (data.success) {
      closeCheckoutModal();
      showOrderSuccess(data.order);
      fetchItems(); // refresh status
      fetchStats();
    } else {
      showToast(data.message || 'Could not place order', 'error');
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-lock text-xs"></i> Confirm & Generate Handover PIN`;
    }
  } catch (err) {
    console.error(err);
    showToast('Network error while processing order', 'error');
    btn.disabled = false;
  }
}

// Show Order Success Modal
function showOrderSuccess(order) {
  document.getElementById('successOrderOtp').textContent = order.otp;
  document.getElementById('successItemTitle').textContent = order.itemTitle;
  document.getElementById('successItemAmount').textContent = formatInr(order.amount);
  document.getElementById('successItemLocation').textContent = order.meetupLocation;
  document.getElementById('successItemPaymentMethod').textContent = order.paymentMethod;

  document.getElementById('orderSuccessModal').classList.remove('hidden');
}

// ----------------- SELL FORM SUBMISSION -----------------
document.getElementById('sellForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const submitBtn = form.querySelector('button[type="submit"]');

  submitBtn.disabled = true;
  submitBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> Uploading Item...`;

  const formData = new FormData(form);
  const imageUrl = formData.get('imageUrl') || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80';

  const payload = {
    title: formData.get('title'),
    category: formData.get('category'),
    condition: formData.get('condition'),
    price: formData.get('price'),
    originalPrice: formData.get('originalPrice'),
    courseCode: formData.get('courseCode'),
    location: formData.get('location'),
    description: formData.get('description'),
    images: [imageUrl],
    sellerId: state.currentUser.id,
    sellerName: state.currentUser.name,
    sellerHostel: state.currentUser.hostel
  };

  try {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (data.success) {
      showToast('Item listed successfully on UniHub!');
      form.reset();
      document.getElementById('sellModal').classList.add('hidden');
      fetchItems();
      fetchStats();
    } else {
      showToast(data.message || 'Failed to list item', 'error');
    }
  } catch (err) {
    showToast('Error uploading item', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Post Listing to Campus`;
  }
});

// Mark item as sold
async function markItemSold(itemId) {
  if (!confirm('Mark this listing as Sold?')) return;
  try {
    const res = await fetch(`/api/items/${itemId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'sold' })
    });
    const data = await res.json();
    if (data.success) {
      showToast('Item marked as sold!');
      fetchItems();
    }
  } catch (err) {
    showToast('Failed to update status', 'error');
  }
}

// Delete item
async function deleteItem(itemId) {
  if (!confirm('Are you sure you want to delete this listing?')) return;
  try {
    const res = await fetch(`/api/items/${itemId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Listing removed');
      fetchItems();
      fetchStats();
    }
  } catch (err) {
    showToast('Failed to delete item', 'error');
  }
}

// ----------------- CHAT / INQUIRY MODAL -----------------
async function openChatModal(itemId) {
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;

  state.activeChat = item;
  document.getElementById('chatSellerName').textContent = `Chat with ${item.sellerName}`;
  document.getElementById('chatItemTitle').textContent = item.title;

  await loadChatMessages(itemId);
  document.getElementById('chatModal').classList.remove('hidden');
}

async function loadChatMessages(itemId) {
  const container = document.getElementById('chatMessagesContainer');
  try {
    const res = await fetch(`/api/chat/${itemId}`);
    const data = await res.json();

    const messages = (data.success && data.chat && data.chat.messages) ? data.chat.messages : [];

    if (messages.length === 0) {
      container.innerHTML = `
        <div class="text-center py-8 text-slate-400 text-xs">
          <i class="fa-regular fa-comment-dots text-2xl mb-2 text-slate-300"></i>
          <p>No messages yet. Ask the seller about item condition or proposed meetup spots!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = messages.map(m => {
      const isMe = m.senderId === state.currentUser.id;
      return `
        <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
          <div class="text-[10px] font-bold text-slate-400 mb-0.5 px-1">${isMe ? 'You' : m.senderName}</div>
          <div class="max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
            isMe 
              ? 'bg-indigo-600 text-white rounded-br-none' 
              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-sm'
          }">
            ${m.text}
          </div>
        </div>
      `;
    }).join('');

    container.scrollTop = container.scrollHeight;
  } catch (err) {
    console.error(err);
  }
}

// Send chat message
document.getElementById('chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('chatInputText');
  const text = input.value.trim();
  if (!text || !state.activeChat) return;

  try {
    const res = await fetch(`/api/chat/${state.activeChat.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        senderId: state.currentUser.id,
        senderName: state.currentUser.name
      })
    });
    input.value = '';
    loadChatMessages(state.activeChat.id);
  } catch (e) {
    console.error(e);
  }
});

// Quick chat suggestion clicks
document.querySelectorAll('.quick-chat-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById('chatInputText');
    input.value = btn.textContent.trim();
    input.focus();
  });
});

// Sample image preset buttons in sell modal
document.querySelectorAll('.preset-img-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById('itemImageUrlInput').value = btn.getAttribute('data-url');
  });
});

// ----------------- ORDERS MODAL -----------------
async function openOrdersModal() {
  document.getElementById('ordersModal').classList.remove('hidden');
  renderOrdersView();
}

async function renderOrdersView() {
  const content = document.getElementById('ordersModalContent');
  const purchasesTab = document.getElementById('tabPurchasesBtn');
  const salesTab = document.getElementById('tabSalesBtn');

  if (state.currentTab === 'purchases') {
    purchasesTab.className = 'pb-3 border-b-2 border-indigo-600 text-indigo-600';
    salesTab.className = 'pb-3 border-b-2 border-transparent text-slate-500 hover:text-slate-800';
  } else {
    salesTab.className = 'pb-3 border-b-2 border-indigo-600 text-indigo-600';
    purchasesTab.className = 'pb-3 border-b-2 border-transparent text-slate-500 hover:text-slate-800';
  }

  try {
    const [ordersRes, itemsRes] = await Promise.all([
      fetch('/api/orders'),
      fetch('/api/items')
    ]);
    const ordersData = await ordersRes.json();
    const itemsData = await itemsRes.json();

    const orders = ordersData.orders || [];
    const myPurchases = orders.filter(o => o.buyerId === state.currentUser.id);
    const myItems = (itemsData.items || []).filter(i => i.sellerId === state.currentUser.id);

    document.getElementById('purchasesCount').textContent = myPurchases.length;
    document.getElementById('salesCount').textContent = myItems.length;

    if (state.currentTab === 'purchases') {
      if (myPurchases.length === 0) {
        content.innerHTML = `
          <div class="text-center py-10 text-slate-400 text-xs">
            <i class="fa-solid fa-receipt text-3xl mb-2 text-slate-300"></i>
            <p>You haven't bought any items yet.</p>
          </div>
        `;
        return;
      }

      content.innerHTML = myPurchases.map(o => `
        <div class="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono font-bold text-slate-500">${o.transactionId || o.id}</span>
            <span class="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2 py-0.5 rounded-full">${o.orderStatus}</span>
          </div>
          <div class="flex items-center justify-between">
            <div>
              <h4 class="text-xs font-bold text-slate-900">${o.itemTitle}</h4>
              <p class="text-[11px] text-slate-500">Seller: ${o.sellerName} (${o.sellerHostel})</p>
              <p class="text-[11px] text-indigo-600 mt-0.5"><i class="fa-solid fa-location-dot"></i> ${o.meetupLocation}</p>
            </div>
            <div class="text-right">
              <span class="text-base font-black text-slate-900">${formatInr(o.amount)}</span>
              <div class="text-[10px] text-slate-400">${o.paymentMethod}</div>
            </div>
          </div>

          <!-- Handover PIN card -->
          <div class="bg-white p-3 rounded-xl border border-indigo-100 flex items-center justify-between">
            <div>
              <span class="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">Handover Verification PIN</span>
              <span class="text-xs text-slate-500">Share this code with seller when you meet:</span>
            </div>
            <div class="text-xl font-mono font-black text-indigo-700 bg-indigo-50 px-3 py-1 rounded-lg border border-indigo-200 tracking-wider">
              ${o.otp}
            </div>
          </div>
        </div>
      `).join('');

    } else {
      // My listed items
      if (myItems.length === 0) {
        content.innerHTML = `
          <div class="text-center py-10 text-slate-400 text-xs">
            <i class="fa-solid fa-box-open text-3xl mb-2 text-slate-300"></i>
            <p>You haven't listed any items for sale yet.</p>
            <button onclick="closeOrdersModal(); openSellModal();" class="mt-3 bg-indigo-600 text-white text-xs font-semibold px-4 py-2 rounded-xl">
              List an Item Now
            </button>
          </div>
        `;
        return;
      }

      content.innerHTML = myItems.map(item => `
        <div class="bg-white border border-slate-200 p-4 rounded-2xl flex items-center justify-between gap-4">
          <img src="${item.images[0]}" alt="${item.title}" class="w-14 h-14 rounded-xl object-cover shrink-0">
          <div class="flex-1 min-w-0">
            <h4 class="text-xs font-bold text-slate-900 truncate">${item.title}</h4>
            <div class="text-xs font-black text-indigo-700 mt-0.5">${formatInr(item.price)}</div>
            <div class="flex items-center gap-2 mt-1">
              <span class="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded">${item.category}</span>
              <span class="${item.status === 'sold' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'} text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                ${item.status}
              </span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            ${item.status !== 'sold' ? `
              <button onclick="markItemSold('${item.id}'); renderOrdersView();" class="bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-emerald-100">
                Mark Sold
              </button>
            ` : ''}
            <button onclick="deleteItem('${item.id}'); renderOrdersView();" class="text-rose-500 hover:bg-rose-50 p-2 rounded-xl text-xs">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>
      `).join('');
    }
  } catch (err) {
    console.error(err);
  }
}

// Switch Demo Profile
function switchDemoUser() {
  const currentIdx = DEMO_USERS.findIndex(u => u.id === state.currentUser.id);
  const nextIdx = (currentIdx + 1) % DEMO_USERS.length;
  state.currentUser = DEMO_USERS[nextIdx];

  updateUserUI();
  showToast(`Switched profile to: ${state.currentUser.name} (${state.currentUser.studentId})`);
  fetchItems();
  document.getElementById('userMenuDropdown').classList.add('hidden');
}

// Update User UI and localStorage
function setUser(user) {
  state.currentUser = user;
  localStorage.setItem('unihub_user', JSON.stringify(user));
  updateUserUI();
  fetchItems();
}

function updateUserUI() {
  document.getElementById('userNameDisplay').textContent = state.currentUser.name;
  document.getElementById('userAvatar').textContent = state.currentUser.name.split(' ').map(n=>n[0]).join('');
  document.getElementById('dropdownUserName').textContent = state.currentUser.name;
  document.getElementById('dropdownUserEmail').textContent = state.currentUser.email;
  document.getElementById('dropdownStudentId').textContent = state.currentUser.studentId || 'STUDENT';
  document.getElementById('dropdownHostel').textContent = state.currentUser.hostel ? state.currentUser.hostel.split(',')[0] : 'Campus';
}

// ----------------- EVENT LISTENERS & SETUP -----------------
function initEventListeners() {
  // Auth Modal Listeners
  const authModal = document.getElementById('authModal');
  const openAuthBtn = document.getElementById('menuLoginBtn');
  const closeAuthBtn = document.getElementById('closeAuthModalBtn');
  const authTabLogin = document.getElementById('authTabLogin');
  const authTabRegister = document.getElementById('authTabRegister');
  const authLoginFormView = document.getElementById('authLoginFormView');
  const authRegisterFormView = document.getElementById('authRegisterFormView');

  if (openAuthBtn) {
    openAuthBtn.addEventListener('click', () => {
      userMenuDropdown.classList.add('hidden');
      authModal.classList.remove('hidden');
    });
  }

  if (closeAuthBtn) {
    closeAuthBtn.addEventListener('click', () => authModal.classList.add('hidden'));
  }

  authTabLogin.addEventListener('click', () => {
    authTabLogin.className = 'flex-1 py-3 text-xs font-bold border-b-2 border-indigo-600 text-indigo-600 transition-colors';
    authTabRegister.className = 'flex-1 py-3 text-xs font-bold border-b-2 border-transparent text-slate-400 hover:text-slate-700 transition-colors';
    authLoginFormView.classList.remove('hidden');
    authRegisterFormView.classList.add('hidden');
  });

  authTabRegister.addEventListener('click', () => {
    authTabRegister.className = 'flex-1 py-3 text-xs font-bold border-b-2 border-indigo-600 text-indigo-600 transition-colors';
    authTabLogin.className = 'flex-1 py-3 text-xs font-bold border-b-2 border-transparent text-slate-400 hover:text-slate-700 transition-colors';
    authRegisterFormView.classList.remove('hidden');
    authLoginFormView.classList.add('hidden');
  });

  // Login Form Submit
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
        authModal.classList.add('hidden');
        showToast(`Signed in as ${data.user.name}!`);
      } else {
        showToast(data.message || 'Login failed', 'error');
      }
    } catch (err) {
      showToast('Network error during login', 'error');
    }
  });

  // Quick Demo Login Buttons
  document.querySelectorAll('.quick-demo-login').forEach(btn => {
    btn.addEventListener('click', async () => {
      const email = btn.getAttribute('data-email');
      const name = btn.getAttribute('data-name');
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, name })
        });
        const data = await res.json();
        if (data.success && data.user) {
          setUser(data.user);
          authModal.classList.add('hidden');
          showToast(`Signed in as ${data.user.name}`);
        }
      } catch (e) {
        console.error(e);
      }
    });
  });

  // Register Form Submit
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const payload = {
      name: formData.get('name'),
      email: formData.get('email'),
      studentId: formData.get('studentId'),
      hostel: formData.get('hostel'),
      phone: formData.get('phone')
    };

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
        authModal.classList.add('hidden');
        showToast(`Welcome to UniHub, ${data.user.name}!`);
        form.reset();
      } else {
        showToast(data.message || 'Registration failed', 'error');
      }
    } catch (e) {
      showToast('Registration error', 'error');
    }
  });

  // Load saved user from localStorage if present
  const savedUser = localStorage.getItem('unihub_user');
  if (savedUser) {
    try {
      state.currentUser = JSON.parse(savedUser);
    } catch (e) {}
  }

  // Modal toggles
  const sellModal = document.getElementById('sellModal');
  const openSellBtn = document.getElementById('openSellModalBtn');
  const closeSellBtn = document.getElementById('closeSellModalBtn');
  const quickSellBtn = document.getElementById('quickSellBtn');

  openSellBtn.addEventListener('click', () => sellModal.classList.remove('hidden'));
  quickSellBtn.addEventListener('click', () => sellModal.classList.remove('hidden'));
  closeSellBtn.addEventListener('click', () => sellModal.classList.add('hidden'));

  // Detail Modal close
  document.getElementById('detailModal').addEventListener('click', (e) => {
    if (e.target.id === 'detailModal') closeDetailModal();
  });

  // Checkout Modal close
  document.getElementById('closeCheckoutModalBtn').addEventListener('click', closeCheckoutModal);

  // Success Modal close
  document.getElementById('closeOrderSuccessBtn').addEventListener('click', () => {
    document.getElementById('orderSuccessModal').classList.add('hidden');
  });
  document.getElementById('viewOrdersAfterSuccessBtn').addEventListener('click', () => {
    document.getElementById('orderSuccessModal').classList.add('hidden');
    openOrdersModal();
  });

  // Chat Modal close
  document.getElementById('closeChatModalBtn').addEventListener('click', () => {
    document.getElementById('chatModal').classList.add('hidden');
  });

  // Orders Modal
  document.getElementById('openOrdersModalBtn').addEventListener('click', openOrdersModal);
  document.getElementById('closeOrdersModalBtn').addEventListener('click', () => {
    document.getElementById('ordersModal').classList.add('hidden');
  });
  document.getElementById('tabPurchasesBtn').addEventListener('click', () => {
    state.currentTab = 'purchases';
    renderOrdersView();
  });
  document.getElementById('tabSalesBtn').addEventListener('click', () => {
    state.currentTab = 'sales';
    renderOrdersView();
  });

  // User Dropdown
  const userDropdownBtn = document.getElementById('userDropdownBtn');
  const userMenuDropdown = document.getElementById('userMenuDropdown');
  userDropdownBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    userMenuDropdown.classList.toggle('hidden');
  });
  document.addEventListener('click', () => {
    userMenuDropdown.classList.add('hidden');
  });

  document.getElementById('switchUserDemoBtn').addEventListener('click', switchDemoUser);
  document.getElementById('menuMyListingsBtn').addEventListener('click', () => {
    userMenuDropdown.classList.add('hidden');
    state.currentTab = 'sales';
    openOrdersModal();
  });
  document.getElementById('menuOrdersBtn').addEventListener('click', () => {
    userMenuDropdown.classList.add('hidden');
    state.currentTab = 'purchases';
    openOrdersModal();
  });
  document.getElementById('logoutBtn').addEventListener('click', () => {
    showToast('Logged out of student session.');
    userMenuDropdown.classList.add('hidden');
  });

  // Search Inputs
  const searchInput = document.getElementById('searchInput');
  const mobileSearchInput = document.getElementById('mobileSearchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');

  function handleSearch(val) {
    state.searchQuery = val;
    if (val.trim()) {
      clearSearchBtn.classList.remove('hidden');
    } else {
      clearSearchBtn.classList.add('hidden');
    }
    fetchItems();
  }

  let debounceTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => handleSearch(e.target.value), 250);
  });
  mobileSearchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => handleSearch(e.target.value), 250);
  });
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    mobileSearchInput.value = '';
    handleSearch('');
  });

  // Filters & Sorting
  document.getElementById('conditionFilter').addEventListener('change', (e) => {
    state.selectedCondition = e.target.value;
    fetchItems();
  });

  document.getElementById('sortBy').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    fetchItems();
  });

  document.getElementById('clearAllFiltersBtn').addEventListener('click', () => {
    state.selectedCategory = 'All';
    state.selectedCondition = 'All';
    state.searchQuery = '';
    searchInput.value = '';
    document.getElementById('conditionFilter').value = 'All';
    renderCategoryPills();
    fetchItems();
  });
}

// App Initialization
window.addEventListener('DOMContentLoaded', () => {
  renderCategoryPills();
  updateUserUI();
  initEventListeners();
  fetchItems();
  fetchStats();
});