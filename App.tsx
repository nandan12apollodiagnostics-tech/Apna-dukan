import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  authenticate,
  deleteProduct,
  ensureFreshAuthSession,
  loadOrders,
  loadProducts,
  OrderRecord,
  ProductRecord,
  saveOrder,
  saveProduct,
  signOut as firebaseSignOut,
} from './firebase';

type Product = {
  id: string;
  name: string;
  detail: string;
  price: number;
  mrp: number;
  category: string;
  emoji: string;
  tint: string;
  offer: string;
};

type CartItem = Product & { qty: number };

const defaultProducts: Product[] = [
  { id: '1', name: 'Aashirvaad Atta', detail: 'Whole wheat · 5 kg', price: 220, mrp: 265, category: 'राशन', emoji: '🌾', tint: '#fff2d6', offer: '17% OFF' },
  { id: '2', name: 'India Gate Basmati', detail: 'Classic rice · 5 kg', price: 399, mrp: 520, category: 'राशन', emoji: '🍚', tint: '#f5edff', offer: '23% OFF' },
  { id: '3', name: 'Amul Taaza Milk', detail: 'Fresh & creamy · 1 L', price: 60, mrp: 68, category: 'डेयरी', emoji: '🥛', tint: '#e8f4ff', offer: '12% OFF' },
  { id: '4', name: 'Fresh Potatoes', detail: 'Farm fresh · 1 kg', price: 30, mrp: 40, category: 'सब्ज़ी', emoji: '🥔', tint: '#f8eee2', offer: '25% OFF' },
  { id: '5', name: 'Fortune Sunflower Oil', detail: 'Healthy cooking · 1 L', price: 150, mrp: 180, category: 'राशन', emoji: '🫗', tint: '#fff4d8', offer: '17% OFF' },
  { id: '6', name: 'Farm Fresh Tomatoes', detail: 'Juicy & red · 1 kg', price: 35, mrp: 50, category: 'सब्ज़ी', emoji: '🍅', tint: '#ffeded', offer: '30% OFF' },
  { id: '7', name: 'Amul Butter', detail: 'Pasteurised · 100 g', price: 58, mrp: 62, category: 'डेयरी', emoji: '🧈', tint: '#fff5ce', offer: '6% OFF' },
  { id: '8', name: 'Fresh Bananas', detail: 'Naturally sweet · 6 pcs', price: 42, mrp: 50, category: 'फल', emoji: '🍌', tint: '#fff8d8', offer: '16% OFF' },
];

const categories = [
  { name: 'सब', icon: '✨' },
  { name: 'राशन', icon: '🌾' },
  { name: 'डेयरी', icon: '🥛' },
  { name: 'सब्ज़ी', icon: '🥬' },
  { name: 'फल', icon: '🍎' },
];

export default function App() {
  const { width } = useWindowDimensions();
  const isWide = width >= 760;
  const isDesktop = width >= 1080;
  const scrollRef = useRef<ScrollView>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState('सब');
  const [search, setSearch] = useState('');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'signIn' | 'create'>('signIn');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>([]);
  const [ordersError, setOrdersError] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [products, setProducts] = useState<Product[]>(defaultProducts);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showOwnerDashboard, setShowOwnerDashboard] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminDetail, setAdminDetail] = useState('');
  const [adminPrice, setAdminPrice] = useState('');
  const [adminMrp, setAdminMrp] = useState('');
  const [adminCategory, setAdminCategory] = useState('राशन');
  const [adminEmoji, setAdminEmoji] = useState('🛒');

  const ownerEmail = (process.env.EXPO_PUBLIC_OWNER_EMAIL || 'kumarnandan251@gmail.com').trim().toLowerCase();
  const isOwner = !!authUser?.email && authUser.email.trim().toLowerCase() === ownerEmail;
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const payment = 'Cash on Delivery';
  const filteredProducts = products.filter((product) => {
    const matchesCategory = category === 'सब' || product.category === category;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${product.name} ${product.detail} ${product.category}`.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    loadProducts()
      .then(async (records: ProductRecord[]) => {
        if (records.length > 0) {
          setProducts(records);
        }
      })
      .catch(() => {
        setProducts(defaultProducts);
      });
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setRecentOrders([]);
      setOrdersError('');
      if (!user) return;

      loadOrders(user)
        .then((orders) => {
          if (auth.currentUser?.uid === user.uid) setRecentOrders(orders);
        })
        .catch((error: unknown) => {
          if (auth.currentUser?.uid === user.uid) {
            setOrdersError(error instanceof Error ? error.message : 'Could not load your order history.');
          }
        });
    });
  }, []);

  useEffect(() => {
    if (!isOwner || !authUser) return;
    loadProducts()
      .then(async (records: ProductRecord[]) => {
        if (records.length === 0) {
          const seeded = await Promise.all(defaultProducts.map((product) =>
            saveProduct(authUser, {
              name: product.name,
              detail: product.detail,
              price: product.price,
              mrp: product.mrp,
              category: product.category,
              emoji: product.emoji,
              tint: product.tint,
              offer: product.offer,
            }),
          ));
          setProducts(seeded);
        } else {
          setProducts(records);
        }
      })
      .catch((error: unknown) => {
        Alert.alert('Could not load products', error instanceof Error ? error.message : 'Please try again.');
      });
  }, [isOwner, authUser]);

  const add = (product: Product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      return existing
        ? current.map((item) => item.id === product.id ? { ...item, qty: item.qty + 1 } : item)
        : [...current, { ...product, qty: 1 }];
    });
  };

  const changeQuantity = (id: string, delta: number) => {
    setCart((current) =>
      current
        .map((item) => item.id === id ? { ...item, qty: item.qty + delta } : item)
        .filter((item) => item.qty > 0),
    );
  };

  const submitOrder = async (session: User) => {
    if (cart.length === 0) {
      Alert.alert('कार्ट खाली है', 'ऑर्डर करने से पहले सामान जोड़ें।');
      return;
    }
    if (!name.trim() || !phone.trim() || !address.trim()) {
      Alert.alert('जानकारी पूरी करें', 'नाम, मोबाइल नंबर और पता भरें।');
      return;
    }
    if (!/^[0-9]{10}$/.test(phone.replace(/\s/g, ''))) {
      Alert.alert('मोबाइल नंबर जांचें', '10 अंकों का मोबाइल नंबर डालें।');
      return;
    }
    setOrderBusy(true);
    setOrdersError('');
    try {
      const freshSession = await ensureFreshAuthSession(session);
      setAuthUser(freshSession);
      const order = await saveOrder(freshSession, {
        itemCount,
        total,
        paymentMethod: payment,
        customerName: name.trim(),
        phone: phone.replace(/\s/g, ''),
        address: address.trim(),
        items: cart.map((item) => ({ id: item.id, name: item.name, price: item.price, qty: item.qty })),
      });
      setRecentOrders((current) => [order, ...current].slice(0, 10));
      setCart([]);
      Alert.alert('Order placed!', `Your order #${order.id} for ₹${order.total} has been saved. You can view it in your recent orders.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save your order. Please try again.';
      setOrdersError(message);
      Alert.alert('Order not placed', message);
    } finally {
      setOrderBusy(false);
    }
  };

  const placeOrder = () => {
    if (cart.length === 0) {
      Alert.alert('कार्ट खाली है', 'ऑर्डर करने से पहले सामान जोड़ें।');
      return;
    }
    if (!name.trim() || !phone.trim() || !address.trim()) {
      Alert.alert('जानकारी पूरी करें', 'नाम, मोबाइल नंबर और पता भरें।');
      return;
    }
    if (!/^[0-9]{10}$/.test(phone.replace(/\s/g, ''))) {
      Alert.alert('मोबाइल नंबर जांचें', '10 अंकों का मोबाइल नंबर डालें।');
      return;
    }
    if (!authUser) {
      setPendingCheckout(true);
      setAuthMode('signIn');
      setAuthError('Sign in or create an account to save and track your order.');
      setShowAuth(true);
      return;
    }
    void submitOrder(authUser);
  };

  const handleAuthentication = async () => {
    const email = authEmail.trim().toLowerCase();
    if (!email || !authPassword) {
      setAuthError('Enter your email address and password.');
      return;
    }
    setAuthBusy(true);
    setAuthError('');
    try {
      const session = await authenticate(email, authPassword, authMode === 'create');
      setAuthUser(session);
      setShowAuth(false);
      setAuthPassword('');
      setOrdersError('');
      const signedInAsOwner = session.email?.trim().toLowerCase() === ownerEmail;
      if (signedInAsOwner && !pendingCheckout) {
        setShowOwnerDashboard(true);
      }
      if (pendingCheckout) {
        setPendingCheckout(false);
        await submitOrder(session);
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not sign you in. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = () => {
    void firebaseSignOut().catch((error: unknown) => {
      Alert.alert('Could not sign out', error instanceof Error ? error.message : 'Please try again.');
    });
  };

  const addProduct = async () => {
    const price = Number(adminPrice);
    const mrp = Number(adminMrp);
    if (!authUser || !isOwner) {
      Alert.alert('Owner access only', 'Sign in with the owner account to manage products.');
      return;
    }
    if (!adminName.trim() || !adminDetail.trim() || price <= 0 || mrp <= 0) {
      Alert.alert('Complete item details', 'Name, detail, selling price and MRP are required.');
      return;
    }
    setAdminBusy(true);
    try {
      const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
      const saved = await saveProduct(authUser, {
        name: adminName.trim(),
        detail: adminDetail.trim(),
        price,
        mrp,
        category: adminCategory,
        emoji: adminEmoji.trim() || '🛒',
        tint: '#eef4ff',
        offer: discount > 0 ? `${discount}% OFF` : 'BEST PRICE',
      });
      setProducts((current) => [saved, ...current]);
      setAdminName('');
      setAdminDetail('');
      setAdminPrice('');
      setAdminMrp('');
      setAdminEmoji('🛒');
      setShowAdmin(false);
      Alert.alert('Item added', `${saved.name} is now live in the store.`);
    } catch (error) {
      Alert.alert('Could not add item', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setAdminBusy(false);
    }
  };

  const removeProduct = (product: Product) => {
    if (!isOwner) return;
    Alert.alert('Delete item?', `${product.name} will be removed from the store.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteProduct(product.id)
            .then(() => {
              setProducts((current) => current.filter((item) => item.id !== product.id));
              if (cart.some((item) => item.id === product.id)) {
                setCart((current) => current.filter((item) => item.id !== product.id));
              }
            })
            .catch((error: unknown) => {
              Alert.alert('Could not delete item', error instanceof Error ? error.message : 'Please try again.');
            });
        },
      },
    ]);
  };

  const jumpToTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      <View style={styles.topBar}>
        <View style={[styles.topBarContent, isWide ? styles.wideContent : styles.mobileTopBarContent]}>
          <TouchableOpacity style={styles.brand} onPress={jumpToTop} accessibilityLabel="Apna Dukaan home">
            <View style={styles.brandMark}><Text style={styles.brandIcon}>a</Text></View>
            <View>
              <Text style={styles.brandName}>apna<Text style={styles.brandNameAccent}>dukaan</Text></Text>
              <Text style={styles.brandTagline}>apni dukaan, apne log</Text>
            </View>
          </TouchableOpacity>
          {isWide ? (
            <>
              <View style={styles.location}>
                <Text style={styles.locationPin}>⌖</Text>
                <View>
                  <Text style={styles.locationLabel}>DELIVERING TO</Text>
                  <Text style={styles.locationValue}>Your location <Text style={styles.chevron}>⌄</Text></Text>
                </View>
              </View>
              <View style={styles.searchBox}>
                <Text style={styles.searchIcon}>⌕</Text>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search for groceries, fruits and more"
                  placeholderTextColor="#718096"
                  value={search}
                  onChangeText={setSearch}
                  returnKeyType="search"
                  accessibilityLabel="Search products"
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Clear search">
                    <Text style={styles.clearSearch}>×</Text>
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={styles.accountButton}
                onPress={() => {
                  if (isOwner) setShowOwnerDashboard(true);
                  else if (authUser) signOut();
                  else { setAuthMode('signIn'); setAuthError(''); setShowAuth(true); }
                }}
              >
                <Text style={styles.accountIcon}>♙</Text>
                <Text style={styles.accountText}>{isOwner ? 'Owner dashboard' : authUser ? 'Sign out' : 'Login'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerCart}
                onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
                accessibilityLabel={`Cart, ${itemCount} items`}
              >
                <View>
                  <Text style={styles.cartIcon}>🛒</Text>
                  {itemCount > 0 && <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{itemCount}</Text></View>}
                </View>
                <Text style={styles.headerCartText}>Cart</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={styles.mobileAccountButton}
                onPress={() => {
                  if (isOwner) setShowOwnerDashboard(true);
                  else if (authUser) signOut();
                  else { setAuthMode('signIn'); setAuthError(''); setShowAuth(true); }
                }}
                accessibilityLabel={isOwner ? 'Owner dashboard' : authUser ? 'Sign out' : 'Sign in'}
              >
                <Text style={styles.accountIcon}>♙</Text>
                <Text style={styles.mobileAccountText}>{isOwner ? 'Admin' : authUser ? 'Sign out' : 'Login'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerCart}
                onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
                accessibilityLabel={`Cart, ${itemCount} items`}
              >
                <View>
                  <Text style={styles.cartIcon}>🛒</Text>
                  {itemCount > 0 && <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{itemCount}</Text></View>}
                </View>
              </TouchableOpacity>
              <View style={[styles.searchBox, styles.mobileSearchBox]}>
                <Text style={styles.searchIcon}>⌕</Text>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search groceries and more"
                  placeholderTextColor="#718096"
                  value={search}
                  onChangeText={setSearch}
                  returnKeyType="search"
                  accessibilityLabel="Search products"
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Clear search">
                    <Text style={styles.clearSearch}>×</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.content, isWide && styles.wideContent]}>
          <View style={styles.deliveryNote}>
            <Text style={styles.deliveryNoteIcon}>⚡</Text>
            <Text style={styles.deliveryNoteText}>Fresh groceries, delivered to your doorstep</Text>
            <Text style={styles.deliveryEta}>In as little as 30 mins</Text>
          </View>

          <View style={[styles.hero, !isWide && styles.heroCompact]}>
            <View style={styles.heroCopy}>
              <View style={styles.heroEyebrow}><Text style={styles.heroEyebrowText}>FRESH PICKS · BIG SAVINGS</Text></View>
              <Text style={[styles.heroTitle, !isWide && styles.heroTitleCompact]}>Your daily{'\n'}freshness, sorted.</Text>
              <Text style={styles.heroSubtitle}>Everything your home needs, at prices you’ll love.</Text>
              <TouchableOpacity
                style={styles.heroButton}
                onPress={() => {
                  setCategory('सब');
                  scrollRef.current?.scrollTo({ y: 320, animated: true });
                }}
              >
                <Text style={styles.heroButtonText}>Shop now <Text style={styles.heroArrow}>→</Text></Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.heroArt, !isWide && styles.heroArtCompact]}>
              <View style={styles.heroCircle}><Text style={styles.heroProduce}>🥦</Text></View>
              <View style={styles.heroFruit}><Text style={styles.heroFruitText}>🍊</Text></View>
              <View style={styles.heroBasket}><Text style={styles.heroBasketText}>🥑</Text></View>
              <View style={styles.heroSticker}><Text style={styles.heroStickerTop}>UP TO</Text><Text style={styles.heroStickerDiscount}>30%</Text><Text style={styles.heroStickerBottom}>OFF</Text></View>
            </View>
            <View style={styles.heroDecorOne} />
            <View style={styles.heroDecorTwo} />
          </View>

          <View style={styles.perks}>
            {[
              { icon: '🚚', title: 'Fast delivery', detail: 'At your doorstep' },
              { icon: '🥬', title: 'Fresh guarantee', detail: 'Quality you trust' },
              { icon: '💸', title: 'Best prices', detail: 'More value daily' },
            ].map((perk) => (
              <View key={perk.title} style={styles.perk}>
                <Text style={styles.perkIcon}>{perk.icon}</Text>
                <View><Text style={styles.perkTitle}>{perk.title}</Text><Text style={styles.perkDetail}>{perk.detail}</Text></View>
              </View>
            ))}
          </View>

          <View style={styles.categorySection}>
            <View style={styles.sectionHeadingRow}>
              <View>
                <Text style={styles.sectionEyebrow}>SHOP BY CATEGORY</Text>
                <Text style={styles.sectionTitle}>What are you looking for?</Text>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
              {categories.map((item) => (
                <TouchableOpacity
                  key={item.name}
                  style={[styles.categoryCard, category === item.name && styles.categoryCardActive]}
                  onPress={() => setCategory(item.name)}
                >
                  <View style={[styles.categoryIconWrap, category === item.name && styles.categoryIconWrapActive]}>
                    <Text style={styles.categoryIcon}>{item.icon}</Text>
                  </View>
                  <Text style={[styles.categoryName, category === item.name && styles.categoryNameActive]}>{item.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.productsSection}>
            <View style={styles.sectionHeadingRow}>
              <View>
                <Text style={styles.sectionEyebrow}>HANDPICKED FOR YOU</Text>
                <Text style={styles.sectionTitle}>{search ? 'Search results' : category === 'सब' ? 'Popular near you' : category}</Text>
              </View>
              <View style={styles.productSectionActions}>
                {isOwner && (
                  <TouchableOpacity style={styles.adminButton} onPress={() => setShowAdmin(true)}>
                    <Text style={styles.adminButtonText}>＋ Add item</Text>
                  </TouchableOpacity>
                )}
                <Text style={styles.resultCount}>{filteredProducts.length} products</Text>
              </View>
            </View>
            {filteredProducts.length > 0 ? (
              <View style={styles.productGrid}>
                {filteredProducts.map((product) => {
                  const cartItem = cart.find((item) => item.id === product.id);
                  return (
                    <View key={product.id} style={[styles.productCard, { width: isDesktop ? '23.7%' : isWide ? '31.6%' : '48%' }]}>
                      <View style={[styles.productImage, { backgroundColor: product.tint }]}>
                        <View style={styles.offerTag}><Text style={styles.offerText}>{product.offer}</Text></View>
                        <TouchableOpacity style={styles.wishlist} onPress={() => Alert.alert('Saved for later', `${product.name} added to your wishlist.`)} accessibilityLabel={`Save ${product.name}`}>
                          <Text style={styles.wishlistIcon}>♡</Text>
                        </TouchableOpacity>
                        {isOwner && (
                          <TouchableOpacity style={styles.adminDeleteButton} onPress={() => removeProduct(product)} accessibilityLabel={`Delete ${product.name}`}>
                            <Text style={styles.adminDeleteText}>Delete</Text>
                          </TouchableOpacity>
                        )}
                        <Text style={styles.productEmoji}>{product.emoji}</Text>
                      </View>
                      <View style={styles.productInfo}>
                        <Text style={styles.productCategory}>{product.category} <Text style={styles.productDot}>·</Text> In stock</Text>
                        <Text style={styles.productName} numberOfLines={1}>{product.name}</Text>
                        <Text style={styles.productDetail} numberOfLines={1}>{product.detail}</Text>
                        <View style={styles.priceRow}>
                          <Text style={styles.productPrice}>₹{product.price}</Text>
                          <Text style={styles.productMrp}>₹{product.mrp}</Text>
                        </View>
                        {cartItem ? (
                          <View style={styles.quantity}>
                            <TouchableOpacity style={styles.quantityButton} onPress={() => changeQuantity(product.id, -1)} accessibilityLabel={`Remove one ${product.name}`}>
                              <Text style={styles.quantityButtonText}>−</Text>
                            </TouchableOpacity>
                            <Text style={styles.quantityText}>{cartItem.qty}</Text>
                            <TouchableOpacity style={styles.quantityButton} onPress={() => changeQuantity(product.id, 1)} accessibilityLabel={`Add one ${product.name}`}>
                              <Text style={styles.quantityButtonText}>+</Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity style={styles.addButton} onPress={() => add(product)}>
                            <Text style={styles.addButtonText}>ADD <Text style={styles.addPlus}>＋</Text></Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptySearch}>
                <Text style={styles.emptySearchIcon}>🔎</Text>
                <Text style={styles.emptySearchTitle}>No products found</Text>
                <Text style={styles.emptySearchText}>Try another search or browse a different category.</Text>
                <TouchableOpacity onPress={() => { setSearch(''); setCategory('सब'); }}>
                  <Text style={styles.resetSearch}>Show all products</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={styles.checkoutSection}>
            <View style={styles.checkoutCard}>
              <View style={styles.checkoutHeading}>
                <View>
                  <Text style={styles.sectionEyebrow}>READY WHEN YOU ARE</Text>
                  <Text style={styles.sectionTitle}>Your order</Text>
                </View>
                <View style={styles.orderCountPill}><Text style={styles.orderCountText}>{itemCount} items</Text></View>
              </View>
              {cart.length > 0 ? (
                <View style={styles.cartLines}>
                  {cart.map((item) => (
                    <View key={item.id} style={styles.cartLine}>
                      <Text style={styles.cartLineEmoji}>{item.emoji}</Text>
                      <View style={styles.cartLineInfo}>
                        <Text style={styles.cartLineName}>{item.name}</Text>
                        <Text style={styles.cartLineDetail}>₹{item.price} × {item.qty}</Text>
                      </View>
                      <Text style={styles.cartLinePrice}>₹{item.price * item.qty}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyCart}>
                  <Text style={styles.emptyCartIcon}>🛒</Text>
                  <Text style={styles.emptyCartText}>Your cart is waiting for something fresh.</Text>
                </View>
              )}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalAmount}>₹{total}</Text>
              </View>
              {authUser && (
                <View style={styles.recentOrders}>
                  <Text style={styles.inputLabel}>RECENT ORDERS</Text>
                  {ordersError ? (
                    <Text style={styles.ordersError}>{ordersError}</Text>
                  ) : recentOrders.length > 0 ? recentOrders.map((order) => (
                    <View key={order.id} style={styles.orderHistoryLine}>
                      <View>
                        <Text style={styles.orderHistoryTitle}>Order #{order.id.slice(-7)}</Text>
                        <Text style={styles.orderHistoryMeta}>{order.itemCount} items · {order.status}</Text>
                      </View>
                      <Text style={styles.orderHistoryTotal}>₹{order.total}</Text>
                    </View>
                  )) : (
                    <Text style={styles.noOrders}>Your placed orders will show up here.</Text>
                  )}
                  <Text style={styles.signedInAs}>Signed in as {authUser.email ?? authUser.uid}</Text>
                </View>
              )}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>DELIVERY DETAILS</Text>
                <TextInput style={styles.input} placeholder="Your name" value={name} onChangeText={setName} autoCapitalize="words" />
                <TextInput style={styles.input} placeholder="10-digit mobile number" keyboardType="phone-pad" value={phone} onChangeText={setPhone} maxLength={10} />
                <TextInput style={[styles.input, styles.addressInput]} placeholder="Complete delivery address" value={address} onChangeText={setAddress} multiline />
              </View>
              <Text style={styles.inputLabel}>PAYMENT METHOD</Text>
              <View style={styles.paymentOptions}>
                <View style={[styles.paymentOption, styles.paymentSelected]}>
                  <Text style={styles.paymentOptionIcon}>💵</Text>
                  <Text style={[styles.paymentOptionText, styles.paymentSelectedText]}>Cash on Delivery</Text>
                  <View style={[styles.radio, styles.radioSelected]} />
                </View>
              </View>
              <TouchableOpacity style={[styles.placeOrder, (itemCount === 0 || orderBusy) && styles.placeOrderDisabled]} onPress={placeOrder} disabled={orderBusy}>
                {orderBusy ? <ActivityIndicator color="white" /> : <Text style={styles.placeOrderText}>Place order <Text style={styles.placeOrderArrow}>→</Text></Text>}
              </TouchableOpacity>
              <Text style={styles.demoNote}>Pay in cash when your order arrives. Orders are saved to your Firebase account.</Text>
            </View>
          </View>
          <Text style={styles.footerText}>Made for your neighbourhood <Text style={styles.footerHeart}>♥</Text> Apna Dukaan</Text>
        </View>
      </ScrollView>

      {!isWide && (
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.bottomItem} onPress={jumpToTop}>
            <Text style={styles.bottomIconActive}>⌂</Text><Text style={styles.bottomLabelActive}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.bottomItem} onPress={() => { setCategory('सब'); scrollRef.current?.scrollTo({ y: 680, animated: true }); }}>
            <Text style={styles.bottomIcon}>▦</Text><Text style={styles.bottomLabel}>Categories</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.bottomItem} onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}>
            <View><Text style={styles.bottomIcon}>🛒</Text>{itemCount > 0 && <View style={styles.bottomBadge}><Text style={styles.bottomBadgeText}>{itemCount}</Text></View>}</View>
            <Text style={styles.bottomLabel}>Cart</Text>
          </TouchableOpacity>
        </View>
      )}
      <Modal
        visible={showOwnerDashboard}
        transparent
        animationType="fade"
        onRequestClose={() => setShowOwnerDashboard(false)}
      >
        <View style={styles.ownerBackdrop}>
          <View style={styles.ownerDashboard}>
            <View style={styles.ownerHeader}>
              <View>
                <Text style={styles.ownerEyebrow}>OWNER DASHBOARD</Text>
                <Text style={styles.ownerTitle}>Apna Dukaan</Text>
              </View>
              <TouchableOpacity style={styles.ownerClose} onPress={() => setShowOwnerDashboard(false)}>
                <Text style={styles.modalCloseText}>×</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.ownerStats}>
              <View style={styles.ownerStat}><Text style={styles.ownerStatValue}>{products.length}</Text><Text style={styles.ownerStatLabel}>Items</Text></View>
              <View style={styles.ownerStat}><Text style={styles.ownerStatValue}>{recentOrders.length}</Text><Text style={styles.ownerStatLabel}>Recent orders</Text></View>
            </View>
            <TouchableOpacity style={styles.ownerAddButton} onPress={() => { setShowOwnerDashboard(false); setShowAdmin(true); }}>
              <Text style={styles.ownerAddButtonText}>＋ Add new item</Text>
            </TouchableOpacity>
            <ScrollView style={styles.ownerProductList} showsVerticalScrollIndicator={false}>
              {products.map((product) => (
                <View key={product.id} style={styles.ownerProductRow}>
                  <Text style={styles.ownerProductEmoji}>{product.emoji}</Text>
                  <View style={styles.ownerProductInfo}>
                    <Text style={styles.ownerProductName}>{product.name}</Text>
                    <Text style={styles.ownerProductDetail}>{product.detail} · ₹{product.price}</Text>
                  </View>
                  <TouchableOpacity style={styles.ownerDeleteButton} onPress={() => removeProduct(product)}>
                    <Text style={styles.ownerDeleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.ownerSignOut} onPress={() => { setShowOwnerDashboard(false); signOut(); }}>
              <Text style={styles.ownerSignOutText}>Sign out owner</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showAdmin}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAdmin(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.adminModal}>
            <View style={styles.authHeader}>
              <Text style={styles.authTitle}>Add store item</Text>
              <TouchableOpacity onPress={() => setShowAdmin(false)}><Text style={styles.modalClose}>×</Text></TouchableOpacity>
            </View>
            <TextInput style={styles.authInput} placeholder="Item name" value={adminName} onChangeText={setAdminName} />
            <TextInput style={styles.authInput} placeholder="Detail, e.g. 1 kg" value={adminDetail} onChangeText={setAdminDetail} />
            <TextInput style={styles.authInput} placeholder="Selling price" value={adminPrice} onChangeText={setAdminPrice} keyboardType="decimal-pad" />
            <TextInput style={styles.authInput} placeholder="MRP" value={adminMrp} onChangeText={setAdminMrp} keyboardType="decimal-pad" />
            <TextInput style={styles.authInput} placeholder="Category: राशन, डेयरी, सब्ज़ी or फल" value={adminCategory} onChangeText={setAdminCategory} />
            <TextInput style={styles.authInput} placeholder="Emoji" value={adminEmoji} onChangeText={setAdminEmoji} />
            <TouchableOpacity style={[styles.authSubmit, adminBusy && styles.authSubmitDisabled]} onPress={() => void addProduct()} disabled={adminBusy}>
              {adminBusy ? <ActivityIndicator color="white" /> : <Text style={styles.authSubmitText}>Add item</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showAuth}
        transparent
        animationType="fade"
        onRequestClose={() => { setShowAuth(false); setPendingCheckout(false); }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.authCard}>
            <TouchableOpacity style={styles.modalClose} onPress={() => { setShowAuth(false); setPendingCheckout(false); }} accessibilityLabel="Close sign in">
              <Text style={styles.modalCloseText}>×</Text>
            </TouchableOpacity>
            <View style={styles.authBrandMark}><Text style={styles.authBrandIcon}>a</Text></View>
            <Text style={styles.authTitle}>{authMode === 'create' ? 'Create your account' : 'Welcome back'}</Text>
            <Text style={styles.authSubtitle}>{authMode === 'create' ? 'Join your neighbourhood store.' : 'Sign in to save your cart and track orders.'}</Text>
            <TextInput
              style={styles.input}
              placeholder="Email address"
              value={authEmail}
              onChangeText={setAuthEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              accessibilityLabel="Email address"
            />
            <TextInput
              style={styles.input}
              placeholder="Password (6 characters minimum)"
              value={authPassword}
              onChangeText={setAuthPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={authMode === 'create' ? 'new-password' : 'current-password'}
              accessibilityLabel="Password"
            />
            {authError ? <Text style={styles.authError}>{authError}</Text> : null}
            <TouchableOpacity style={styles.authSubmit} onPress={() => void handleAuthentication()} disabled={authBusy}>
              {authBusy
                ? <ActivityIndicator color="white" />
                : <Text style={styles.authSubmitText}>{authMode === 'create' ? 'Create account' : 'Sign in'}</Text>}
            </TouchableOpacity>
            <View style={styles.authSwitchRow}>
              <Text style={styles.authSwitchText}>{authMode === 'create' ? 'Already have an account?' : 'New to Apna Dukaan?'}</Text>
              <TouchableOpacity onPress={() => { setAuthMode(authMode === 'create' ? 'signIn' : 'create'); setAuthError(''); }}>
                <Text style={styles.authSwitchLink}>{authMode === 'create' ? ' Sign in' : ' Create account'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.authPrivacy}>Your account and order history are secured by Firebase.</Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f7fa' },
  topBar: { backgroundColor: '#1769e0', zIndex: 2 },
  topBarContent: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 20,
  },
  mobileTopBarContent: { minHeight: 0, flexWrap: 'wrap', paddingHorizontal: 15, paddingVertical: 11, rowGap: 10, columnGap: 0 },
  wideContent: { width: '100%', maxWidth: 1180, alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#ffe500', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  brandIcon: { color: '#1558b0', fontSize: 28, fontWeight: '900', fontStyle: 'italic', lineHeight: 32 },
  brandName: { color: 'white', fontSize: 19, fontWeight: '800', letterSpacing: -0.7 },
  brandNameAccent: { color: '#ffe500' },
  brandTagline: { color: '#d9e8ff', fontSize: 10, marginTop: 1 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 120 },
  locationPin: { color: '#ffe500', fontSize: 26 },
  locationLabel: { color: '#cfe1ff', fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  locationValue: { color: 'white', fontSize: 12, fontWeight: '700', marginTop: 2 },
  chevron: { color: '#ffe500' },
  searchBox: { flex: 1, minWidth: 100, height: 42, borderRadius: 9, backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  searchIcon: { color: '#1769e0', fontSize: 25, lineHeight: 28 },
  searchInput: { flex: 1, color: '#162235', fontSize: 13, paddingVertical: 7 },
  clearSearch: { color: '#5e6f84', fontSize: 24, paddingHorizontal: 3 },
  accountButton: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 5 },
  accountIcon: { color: 'white', fontSize: 21 },
  accountText: { color: 'white', fontSize: 13, fontWeight: '700' },
  mobileAccountButton: { alignItems: 'center', justifyContent: 'center', minWidth: 42, paddingHorizontal: 3, paddingVertical: 4 },
  mobileAccountText: { color: 'white', fontSize: 8, fontWeight: '800', marginTop: 1 },
  headerCart: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 5 },
  cartIcon: { fontSize: 23 },
  headerCartText: { color: 'white', fontSize: 13, fontWeight: '700' },
  cartBadge: { position: 'absolute', top: -5, right: -7, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: '#ffe500', alignItems: 'center', justifyContent: 'center' },
  cartBadgeText: { color: '#183a70', fontSize: 10, fontWeight: '800' },
  mobileSearchBox: { flexBasis: '100%', width: '100%' },
  scrollContent: { paddingBottom: 24 },
  content: { paddingHorizontal: 16 },
  deliveryNote: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 7 },
  deliveryNoteIcon: { color: '#ed8b13', fontSize: 16 },
  deliveryNoteText: { color: '#40516a', fontSize: 12, fontWeight: '600', flex: 1 },
  deliveryEta: { color: '#1769e0', fontSize: 11, fontWeight: '700' },
  hero: { minHeight: 250, borderRadius: 18, backgroundColor: '#eaf2ff', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 30, marginTop: 6, position: 'relative' },
  heroCompact: { minHeight: 230, paddingHorizontal: 20 },
  heroCopy: { flex: 1, zIndex: 1, paddingVertical: 23 },
  heroEyebrow: { alignSelf: 'flex-start', borderRadius: 5, backgroundColor: '#ffe500', paddingHorizontal: 8, paddingVertical: 5, marginBottom: 11 },
  heroEyebrowText: { color: '#27456f', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  heroTitle: { color: '#142d50', fontSize: 34, lineHeight: 38, fontWeight: '900', letterSpacing: -1.2 },
  heroTitleCompact: { fontSize: 27, lineHeight: 31 },
  heroSubtitle: { color: '#586e8d', fontSize: 12, marginTop: 9, maxWidth: 300, lineHeight: 18 },
  heroButton: { alignSelf: 'flex-start', backgroundColor: '#1769e0', paddingHorizontal: 17, paddingVertical: 10, borderRadius: 8, marginTop: 15 },
  heroButtonText: { color: 'white', fontSize: 12, fontWeight: '800' },
  heroArrow: { color: '#ffe500', fontSize: 16 },
  heroArt: { width: 300, height: 230, alignItems: 'center', justifyContent: 'center', position: 'relative', zIndex: 1 },
  heroArtCompact: { width: 145, height: 205, marginLeft: -8 },
  heroCircle: { width: 175, height: 175, borderRadius: 90, backgroundColor: '#d8eaff', alignItems: 'center', justifyContent: 'center', borderWidth: 10, borderColor: '#f5f9ff' },
  heroProduce: { fontSize: 94 },
  heroFruit: { position: 'absolute', right: 28, bottom: 30, width: 70, height: 70, borderRadius: 36, backgroundColor: '#fff0d9', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#f5f9ff' },
  heroFruitText: { fontSize: 39 },
  heroBasket: { position: 'absolute', left: 16, bottom: 28, width: 66, height: 66, borderRadius: 34, backgroundColor: '#e3f3e7', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#f5f9ff' },
  heroBasketText: { fontSize: 36 },
  heroSticker: { position: 'absolute', right: 11, top: 16, width: 66, height: 66, borderRadius: 34, backgroundColor: '#ff7b55', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '9deg' }] },
  heroStickerTop: { color: 'white', fontSize: 8, fontWeight: '800' },
  heroStickerDiscount: { color: 'white', fontSize: 17, fontWeight: '900', lineHeight: 18 },
  heroStickerBottom: { color: 'white', fontSize: 9, fontWeight: '900' },
  heroDecorOne: { position: 'absolute', width: 190, height: 190, borderRadius: 100, backgroundColor: '#dceaff', right: -46, top: -87 },
  heroDecorTwo: { position: 'absolute', width: 110, height: 110, borderRadius: 60, backgroundColor: '#e0edff', right: 250, bottom: -75 },
  perks: { flexDirection: 'row', backgroundColor: 'white', borderRadius: 12, paddingVertical: 15, paddingHorizontal: 12, marginTop: 14, justifyContent: 'space-around', borderWidth: 1, borderColor: '#edf0f4' },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkIcon: { fontSize: 23 },
  perkTitle: { color: '#24344b', fontSize: 11, fontWeight: '800' },
  perkDetail: { color: '#8290a1', fontSize: 10, marginTop: 2 },
  categorySection: { marginTop: 27 },
  productsSection: { marginTop: 28 },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 13 },
  productSectionActions: { alignItems: 'flex-end', gap: 6 },
  adminButton: { backgroundColor: '#1769e0', borderRadius: 7, paddingHorizontal: 12, paddingVertical: 7 },
  adminButtonText: { color: 'white', fontSize: 11, fontWeight: '800' },
  sectionEyebrow: { color: '#6f83a0', fontSize: 9, fontWeight: '800', letterSpacing: 1.15, marginBottom: 4 },
  sectionTitle: { color: '#182b45', fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  categoryList: { gap: 12, paddingVertical: 3, paddingRight: 8 },
  categoryCard: { alignItems: 'center', width: 83, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e9edf3', backgroundColor: 'white' },
  categoryCardActive: { borderColor: '#1769e0', backgroundColor: '#edf4ff' },
  categoryIconWrap: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#f2f5fa', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  categoryIconWrapActive: { backgroundColor: '#dceaff' },
  categoryIcon: { fontSize: 24 },
  categoryName: { color: '#4d5c70', fontSize: 11, fontWeight: '700' },
  categoryNameActive: { color: '#1769e0' },
  resultCount: { color: '#8895a5', fontSize: 11, paddingBottom: 3 },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  productCard: { backgroundColor: 'white', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#edf0f4', marginBottom: 2 },
  productImage: { height: 142, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  offerTag: { position: 'absolute', top: 9, left: 9, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 4, backgroundColor: '#e7f6ec', zIndex: 1 },
  offerText: { color: '#168042', fontSize: 9, fontWeight: '900' },
  wishlist: { position: 'absolute', top: 6, right: 8, width: 28, height: 28, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.82)', alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  wishlistIcon: { color: '#738198', fontSize: 20, lineHeight: 22 },
  adminDeleteButton: { position: 'absolute', left: 8, bottom: 8, backgroundColor: '#fff0f0', borderWidth: 1, borderColor: '#ffbcbc', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, zIndex: 2 },
  adminDeleteText: { color: '#c92a2a', fontSize: 9, fontWeight: '900' },
  productEmoji: { fontSize: 67 },
  productInfo: { paddingHorizontal: 11, paddingTop: 10, paddingBottom: 11 },
  productCategory: { color: '#7c8a9b', fontSize: 9, fontWeight: '600' },
  productDot: { color: '#b8c2ce' },
  productName: { color: '#25354b', fontSize: 12, fontWeight: '800', marginTop: 5 },
  productDetail: { color: '#8995a4', fontSize: 10, marginTop: 3 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  productPrice: { color: '#192a42', fontSize: 15, fontWeight: '900' },
  productMrp: { color: '#9aa5b2', fontSize: 10, textDecorationLine: 'line-through' },
  addButton: { borderWidth: 1, borderColor: '#1769e0', borderRadius: 7, height: 34, marginTop: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fbff' },
  addButtonText: { color: '#1769e0', fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  addPlus: { fontSize: 13 },
  quantity: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1769e0', borderRadius: 7, height: 34, marginTop: 10, paddingHorizontal: 9 },
  quantityButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  quantityButtonText: { color: 'white', fontSize: 20, lineHeight: 24 },
  quantityText: { minWidth: 20, color: 'white', textAlign: 'center', fontWeight: '800', fontSize: 12 },
  emptySearch: { alignItems: 'center', backgroundColor: 'white', borderRadius: 12, padding: 30, borderWidth: 1, borderColor: '#edf0f4' },
  emptySearchIcon: { fontSize: 32 },
  emptySearchTitle: { color: '#24344b', fontSize: 16, fontWeight: '800', marginTop: 8 },
  emptySearchText: { color: '#8290a1', fontSize: 12, textAlign: 'center', marginTop: 5 },
  resetSearch: { color: '#1769e0', fontSize: 12, fontWeight: '800', marginTop: 14 },
  checkoutSection: { marginTop: 30, marginBottom: 12 },
  checkoutCard: { backgroundColor: 'white', borderRadius: 14, padding: 18, borderWidth: 1, borderColor: '#e9edf3', maxWidth: 660, width: '100%', alignSelf: 'center' },
  checkoutHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 },
  orderCountPill: { backgroundColor: '#edf4ff', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  orderCountText: { color: '#1769e0', fontSize: 10, fontWeight: '800' },
  emptyCart: { minHeight: 75, backgroundColor: '#f7f9fc', borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, marginTop: 7 },
  emptyCartIcon: { fontSize: 21 },
  emptyCartText: { color: '#7e8b9b', fontSize: 11 },
  cartLines: { marginTop: 4, marginBottom: 8 },
  cartLine: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f2f5', gap: 9 },
  cartLineEmoji: { fontSize: 22 },
  cartLineInfo: { flex: 1 },
  cartLineName: { color: '#26364c', fontSize: 11, fontWeight: '700' },
  cartLineDetail: { color: '#8a96a5', fontSize: 10, marginTop: 2 },
  cartLinePrice: { color: '#26364c', fontSize: 12, fontWeight: '800' },
  recentOrders: { backgroundColor: '#f8faff', borderRadius: 9, padding: 11, marginBottom: 13 },
  orderHistoryLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e9eef6' },
  orderHistoryTitle: { color: '#334760', fontSize: 11, fontWeight: '800' },
  orderHistoryMeta: { color: '#8b98a8', fontSize: 10, marginTop: 3, textTransform: 'capitalize' },
  orderHistoryTotal: { color: '#253952', fontSize: 12, fontWeight: '800' },
  noOrders: { color: '#8794a4', fontSize: 10, marginTop: 4 },
  ordersError: { color: '#b33a3a', fontSize: 10, lineHeight: 15 },
  signedInAs: { color: '#8794a4', fontSize: 9, marginTop: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#e9edf3' },
  totalLabel: { color: '#35465d', fontSize: 13, fontWeight: '700' },
  totalAmount: { color: '#182b45', fontSize: 19, fontWeight: '900' },
  inputGroup: { marginBottom: 8 },
  inputLabel: { color: '#718198', fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 9, marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#e0e5ec', borderRadius: 8, paddingHorizontal: 11, paddingVertical: 10, marginBottom: 8, color: '#26364c', fontSize: 12, backgroundColor: '#fcfdff' },
  addressInput: { minHeight: 65, textAlignVertical: 'top' },
  paymentOptions: { flexDirection: 'row', gap: 9, marginTop: 1 },
  paymentOption: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 11, borderRadius: 8, borderWidth: 1, borderColor: '#e2e7ee' },
  paymentSelected: { borderColor: '#1769e0', backgroundColor: '#f5f9ff' },
  paymentOptionIcon: { fontSize: 15 },
  paymentOptionText: { color: '#59697d', fontSize: 10, fontWeight: '700', flex: 1 },
  paymentSelectedText: { color: '#1769e0' },
  radio: { width: 14, height: 14, borderRadius: 8, borderWidth: 1, borderColor: '#b8c2cf' },
  radioSelected: { borderWidth: 4, borderColor: '#1769e0' },
  placeOrder: { backgroundColor: '#1769e0', borderRadius: 8, height: 45, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  placeOrderDisabled: { backgroundColor: '#91b5ec' },
  placeOrderText: { color: 'white', fontSize: 13, fontWeight: '800' },
  placeOrderArrow: { color: '#ffe500', fontSize: 17 },
  demoNote: { color: '#a0a9b5', fontSize: 9, textAlign: 'center', marginTop: 9 },
  footerText: { color: '#8a96a5', textAlign: 'center', fontSize: 10, marginVertical: 17 },
  footerHeart: { color: '#ef7a65' },
  bottomBar: { height: 59, flexDirection: 'row', backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#e8ecf1', justifyContent: 'space-around', alignItems: 'center', paddingBottom: 2 },
  bottomItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  bottomIcon: { color: '#7f8b9b', fontSize: 19, lineHeight: 22 },
  bottomIconActive: { color: '#1769e0', fontSize: 22, lineHeight: 22 },
  bottomLabel: { color: '#7f8b9b', fontSize: 9 },
  bottomLabelActive: { color: '#1769e0', fontSize: 9, fontWeight: '800' },
  bottomBadge: { position: 'absolute', right: -9, top: -3, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: '#ffe500', alignItems: 'center', justifyContent: 'center' },
  bottomBadgeText: { color: '#28446d', fontSize: 8, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11, 25, 45, 0.52)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  ownerBackdrop: { flex: 1, backgroundColor: '#eef3f8', padding: 12, paddingTop: 28 },
  ownerDashboard: { flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 16 },
  ownerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  ownerEyebrow: { color: '#1769e0', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  ownerTitle: { color: '#182b45', fontSize: 22, fontWeight: '900', marginTop: 3 },
  ownerClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#eef3f8', alignItems: 'center', justifyContent: 'center' },
  ownerStats: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  ownerStat: { flex: 1, backgroundColor: '#edf4ff', borderRadius: 10, padding: 12 },
  ownerStatValue: { color: '#1769e0', fontSize: 20, fontWeight: '900' },
  ownerStatLabel: { color: '#687a92', fontSize: 10, marginTop: 2 },
  ownerAddButton: { height: 44, borderRadius: 8, backgroundColor: '#1769e0', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  ownerAddButtonText: { color: 'white', fontSize: 13, fontWeight: '800' },
  ownerProductList: { flex: 1 },
  ownerProductRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#edf0f4', paddingVertical: 10 },
  ownerProductEmoji: { fontSize: 25, width: 38, textAlign: 'center' },
  ownerProductInfo: { flex: 1, marginHorizontal: 8 },
  ownerProductName: { color: '#24344b', fontSize: 12, fontWeight: '800' },
  ownerProductDetail: { color: '#8290a1', fontSize: 10, marginTop: 2 },
  ownerDeleteButton: { borderRadius: 6, borderWidth: 1, borderColor: '#ffcaca', backgroundColor: '#fff2f2', paddingHorizontal: 9, paddingVertical: 7 },
  ownerDeleteText: { color: '#c92a2a', fontSize: 9, fontWeight: '900' },
  ownerSignOut: { height: 42, borderRadius: 8, borderWidth: 1, borderColor: '#dfe5ed', alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  ownerSignOutText: { color: '#59697d', fontSize: 12, fontWeight: '800' },
  adminModal: { width: '100%', maxWidth: 420, backgroundColor: 'white', borderRadius: 18, padding: 24, shadowColor: '#0f2745', shadowOpacity: 0.2, shadowRadius: 24, elevation: 8 },
  authHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  authInput: { height: 46, borderWidth: 1, borderColor: '#dfe5ed', borderRadius: 9, paddingHorizontal: 12, color: '#1e3047', fontSize: 13, marginBottom: 10, backgroundColor: '#fff' },
  authCard: { width: '100%', maxWidth: 420, backgroundColor: 'white', borderRadius: 18, padding: 24, position: 'relative', shadowColor: '#0f2745', shadowOpacity: 0.2, shadowRadius: 24, elevation: 8 },
  modalClose: { position: 'absolute', right: 12, top: 10, width: 32, height: 32, borderRadius: 17, backgroundColor: '#f1f4f8', alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  modalCloseText: { color: '#63748a', fontSize: 24, lineHeight: 27 },
  authBrandMark: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#ffe500', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  authBrandIcon: { color: '#1558b0', fontSize: 29, fontWeight: '900', fontStyle: 'italic', lineHeight: 33 },
  authTitle: { color: '#182b45', fontSize: 22, fontWeight: '900' },
  authSubtitle: { color: '#8190a3', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 18 },
  authError: { color: '#b33a3a', fontSize: 11, lineHeight: 16, marginBottom: 9 },
  authSubmit: { height: 44, borderRadius: 8, backgroundColor: '#1769e0', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  authSubmitDisabled: { backgroundColor: '#91b5ec' },
  authSubmitText: { color: 'white', fontSize: 13, fontWeight: '800' },
  authSwitchRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 },
  authSwitchText: { color: '#7d8b9b', fontSize: 11 },
  authSwitchLink: { color: '#1769e0', fontSize: 11, fontWeight: '800' },
  authPrivacy: { color: '#a2acb8', textAlign: 'center', fontSize: 9, marginTop: 17 },
});
