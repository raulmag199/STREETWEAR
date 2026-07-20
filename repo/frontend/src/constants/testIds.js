export const HOME = {
  emergentLink: "home-emergent-link",
  ctaStart: "home-cta-start-studio",
  ctaCatalog: "home-cta-catalog",
  featureCard: (i) => `home-feature-card-${i}`,
};

export const NAV = {
  logo: "nav-logo",
  home: "nav-link-home",
  studio: "nav-link-studio",
  closet: "nav-link-closet",
  cart: "nav-link-cart",
  cartCount: "nav-cart-count",
  langToggle: "nav-lang-toggle",
  langEn: "nav-lang-en",
  langEs: "nav-lang-es",
};

export const STUDIO = {
  root: "studio-root",
  canvas: "studio-canvas",
  productTshirt: "studio-product-tshirt",
  productHoodie: "studio-product-hoodie",
  colorSwatch: (hex) => `studio-color-${hex.replace('#', '').toLowerCase()}`,
  sizeButton: (size) => `studio-size-${size.toLowerCase()}`,
  viewFront: "studio-view-front",
  viewBack: "studio-view-back",
  uploadInput: "studio-upload-input",
  uploadTrigger: "studio-upload-trigger",
  deleteDesign: "studio-delete-design",
  centerDesign: "studio-center-design",
  clearAll: "studio-clear-all",
  addToCart: "studio-add-to-cart",
  saveDesign: "studio-save-design",
  shareDesign: "studio-share-design",
  toolTab: (tab) => `studio-tab-${tab}`,
  addTextButton: "studio-add-text",
  textInput: (id) => `studio-text-input-${id}`,
  textFont: (id) => `studio-text-font-${id}`,
  textDelete: (id) => `studio-text-delete-${id}`,
};

export const CLOSET = {
  root: "closet-root",
  empty: "closet-empty",
  item: (id) => `closet-item-${id}`,
  loadItem: (id) => `closet-load-${id}`,
  shareItem: (id) => `closet-share-${id}`,
  deleteItem: (id) => `closet-delete-${id}`,
};

export const SHARE = {
  root: "share-root",
  remix: "share-remix",
  notFound: "share-not-found",
};

export const CART = {
  root: "cart-root",
  empty: "cart-empty",
  item: (id) => `cart-item-${id}`,
  removeItem: (id) => `cart-remove-${id}`,
  checkout: "cart-checkout",
  clear: "cart-clear",
  total: "cart-total",
  checkoutForm: "cart-checkout-form",
  fieldName: "checkout-field-name",
  fieldEmail: "checkout-field-email",
  fieldAddress: "checkout-field-address",
  fieldCity: "checkout-field-city",
  fieldCountry: "checkout-field-country",
  placeOrder: "checkout-place-order",
  closeCheckout: "checkout-close",
};

export const ADMIN = {
  root: "admin-root",
  loginForm: "admin-login-form",
  tokenInput: "admin-token-input",
  loginBtn: "admin-login-btn",
  logoutBtn: "admin-logout-btn",
  ordersTable: "admin-orders-table",
  orderRow: (id) => `admin-order-${id}`,
  orderStatusSelect: (id) => `admin-status-${id}`,
  empty: "admin-empty",
  statCard: (name) => `admin-stat-${name}`,
  tab: (name) => `admin-tab-${name}`,
  orderEditBtn: (id) => `admin-order-edit-${id}`,
  orderDeleteBtn: (id) => `admin-order-delete-${id}`,
  productsTable: "admin-products-table",
  productRow: (id) => `admin-product-${id}`,
  productDeleteBtn: (id) => `admin-product-delete-${id}`,
  productCreateForm: "admin-product-create-form",
  usersTable: "admin-users-table",
  userRow: (id) => `admin-user-${id}`,
  userAdminToggle: (id) => `admin-user-admin-toggle-${id}`,
  userDeleteBtn: (id) => `admin-user-delete-${id}`,
  uploadsTable: "admin-uploads-table",
  uploadDeleteBtn: (id) => `admin-upload-delete-${id}`,
  savedDesignsTable: "admin-saved-designs-table",
  savedDesignDeleteBtn: (id) => `admin-saved-design-delete-${id}`,
};

export const LOGIN = {
  emailInput: "login-email-input",
  passwordInput: "login-password-input",
  submitButton: "login-submit-button",
  forgotPasswordLink: "login-forgot-password-link",
  registerLink: "login-register-link",
};

export const REGISTER = {
  nameInput: "register-name-input",
  emailInput: "register-email-input",
  passwordInput: "register-password-input",
  passwordConfirmInput: "register-password-confirm-input",
  submitButton: "register-submit-button",
  loginLink: "register-login-link",
};

export const LOGOUT = {
  button: "logout-button",
};

export const REVIEWS = {
  root: "reviews-root",
  summary: "reviews-summary",
  form: "reviews-form",
  starInput: "reviews-star-input",
  commentInput: "reviews-comment-input",
  submitBtn: "reviews-submit-btn",
  empty: "reviews-empty",
  item: (id) => `reviews-item-${id}`,
  deleteBtn: (id) => `reviews-delete-${id}`,
};

export const COOKIES = {
  banner: "cookies-banner",
  acceptAll: "cookies-accept-all",
  rejectAll: "cookies-reject-all",
  customize: "cookies-customize",
  customizePanel: "cookies-customize-panel",
  analyticsToggle: "cookies-analytics-toggle",
  advertisingToggle: "cookies-advertising-toggle",
  savePrefs: "cookies-save-prefs",
  reopenLink: "cookies-reopen-link",
};
