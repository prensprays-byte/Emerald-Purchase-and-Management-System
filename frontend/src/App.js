import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => sessionStorage.getItem('emerald_logged_in') === 'true');
  const [userRole, setUserRole] = useState(() => sessionStorage.getItem('emerald_user_role') || '');
  const [username, setUsername] = useState(() => sessionStorage.getItem('emerald_username') || '');
  const [activeTab, setActiveTab] = useState('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [notiFilter, setNotiFilter] = useState('all');
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [expandedOrders, setExpandedOrders] = useState({});
  const ORDERS_PREVIEW_COUNT = 5;
  const toggleOrderDetails = (id) =>
    setExpandedOrders((prev) => ({ ...prev, [id]: !prev[id] }));

  const [isRegistering, setIsRegistering] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [appliances, setAppliances] = useState([]);
  const [orders, setOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [systemUsers, setSystemUsers] = useState([]);
  const [search, setSearch] = useState('');

  const [lastSeenPurchaseId, setLastSeenPurchaseId] = useState(0);

  const [selectedMainCategory, setSelectedMainCategory] = useState('All');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [showAuditReportModal, setShowAuditReportModal] = useState(false);
  const [showRestockConfirmModal, setShowRestockConfirmModal] = useState(false);
  const [showSaleConfirmModal, setShowSaleConfirmModal] = useState(false);
  const [isSubmittingRestock, setIsSubmittingRestock] = useState(false);
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);

  const [incidentForm, setIncidentForm] = useState({ category: 'Furniture', product_name: '', description: '' });
  const [auditReportForm, setAuditReportForm] = useState({
    anomaly_type: 'Restock Quantity Discrepancy',
    product_name: '',
    reference_id: '',
    description: ''
  });

  const categoriesList = ['Furniture', 'Storage and Organizer', 'Appliance'];
  const anomalyTypesList = [
    'Restock Quantity Discrepancy',
    'Stock vs. Record Mismatch',
    'Damaged / Missing Units'
  ];

  const [productForm, setProductForm] = useState({
    name: '',
    category: 'Furniture',
    item_code: '',
    brand: '',
    size_value: '',
    size_unit: 'cm',
    quantity: '',
    price: ''
  });

  const [selectedItem, setSelectedItem] = useState(null);
  const [purchaseQty, setPurchaseQty] = useState(1);
  const [editFormData, setEditFormData] = useState({});
  const [editSizeValue, setEditSizeValue] = useState('');
  const [editSizeUnit, setEditSizeUnit] = useState('cm');

  const syncChannelRef = useRef(null);

  const getPurchaseStorageKey = useCallback(
    (user = username, role = userRole) =>
      `emerald_last_seen_purchase_${(user || 'guest').toLowerCase()}_${(role || 'default').toLowerCase()}`,
    [username, userRole]
  );

  useEffect(() => {
    if (!isLoggedIn || !username) {
      setLastSeenPurchaseId(0);
      return;
    }
    const saved = localStorage.getItem(getPurchaseStorageKey(username, userRole));
    setLastSeenPurchaseId(saved ? Number(saved) || 0 : 0);
  }, [isLoggedIn, username, userRole, getPurchaseStorageKey]);

  const latestPurchaseId = purchases.reduce(
    (maxId, p) => Math.max(maxId, Number(p.id || 0)),
    0
  );

  useEffect(() => {
    if (!isLoggedIn || activeTab !== 'history') return;
    if (latestPurchaseId > lastSeenPurchaseId) {
      setLastSeenPurchaseId(latestPurchaseId);
      if (username) {
        localStorage.setItem(getPurchaseStorageKey(username, userRole), String(latestPurchaseId));
      }
    }
  }, [isLoggedIn, activeTab, latestPurchaseId, lastSeenPurchaseId, username, userRole, getPurchaseStorageKey]);

  const unseenPurchasesCount = purchases.filter(
    (p) => Number(p.id || 0) > lastSeenPurchaseId
  ).length;

  const isItemLowStock = (item) => {
    if (!item) return false;
    const qty = Number(item.quantity || 0);
    return qty <= 50;
  };

  const isPendingAdminApprovalStatus = (st) => {
    const s = (st || '').trim().toLowerCase();
    return s.startsWith('pending admin') || s.startsWith('pending audit');
  };

  const isDeclinedStatus = (st) => {
    const s = (st || '').trim().toLowerCase();
    return s.startsWith('declined') || s.startsWith('not approved');
  };

  const fetchAppliances = useCallback(async () => {
    try {
      let url = `${API_URL}/api/inventory`;
      const params = new URLSearchParams();

      if (selectedMainCategory !== 'All') params.append('category', selectedMainCategory);
      if (params.toString()) url += `?${params.toString()}`;

      const response = await axios.get(url);
      setAppliances(response.data.map(item => ({ ...item, max_stock: item.max_stock || 100 })));
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  }, [selectedMainCategory]);

  const fetchOrders = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/orders`);
      setOrders(response.data);
    } catch (error) {
      console.error('Error fetching orders:', error);
    }
  }, []);

  const fetchPurchases = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/purchases`);
      setPurchases(response.data);
    } catch (error) {
      console.error('Error fetching purchases:', error);
    }
  }, []);

  const fetchIncidents = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/incidents`);
      setIncidents(response.data);
    } catch (error) {
      console.error('Error fetching incidents:', error);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/users`);
      setSystemUsers(response.data);

      // Apply a role change made by the Admin without needing to log in again.
      const me = response.data.find((u) => u.username === username);
      if (me && me.role !== userRole) {
        setUserRole(me.role);
        sessionStorage.setItem('emerald_user_role', me.role);
        setActiveTab('home');
        setNotiFilter('all');
        setSelectedItem(null);
        setShowAddModal(false);
        setShowIncidentModal(false);
        setShowAuditReportModal(false);
        setShowRestockConfirmModal(false);
        setShowSaleConfirmModal(false);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  }, [username, userRole]);

  const refreshAllData = useCallback(async () => {
    await Promise.all([
      fetchAppliances(),
      fetchOrders(),
      fetchPurchases(),
      fetchIncidents(),
      fetchUsers()
    ]);
  }, [fetchAppliances, fetchOrders, fetchPurchases, fetchIncidents, fetchUsers]);

  const notifyOtherTabs = (eventType) => {
    if (syncChannelRef.current) {
      syncChannelRef.current.postMessage({ type: eventType });
    }
  };

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('emerald_system_sync');
      syncChannelRef.current = channel;
      channel.onmessage = () => {
        if (isLoggedIn) {
          refreshAllData();
        }
      };
      return () => {
        channel.close();
        syncChannelRef.current = null;
      };
    }
  }, [isLoggedIn, refreshAllData]);

  useEffect(() => {
    if (!isLoggedIn) return;

    refreshAllData();

    const intervalId = setInterval(() => {
      refreshAllData();
    }, 5000);

    return () => clearInterval(intervalId);
  }, [isLoggedIn, refreshAllData]);

  const navigateToTab = (tabName, filterName = 'all') => {
    setActiveTab(tabName);
    setNotiFilter(tabName === 'notifications' ? filterName : 'all');

    if (tabName === 'history' && latestPurchaseId > lastSeenPurchaseId) {
      setLastSeenPurchaseId(latestPurchaseId);
      if (username) {
        localStorage.setItem(getPurchaseStorageKey(username, userRole), String(latestPurchaseId));
      }
    }

    if (isLoggedIn) {
      refreshAllData();
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${API_URL}/api/login`, { username: loginUsername, password: loginPassword });
      if (response.data.message === 'Login successful') {
        const user = response.data.user;
        setIsLoggedIn(true);
        setUserRole(user.role);
        setUsername(user.username);
        setActiveTab('home');
        setNotiFilter('all');

        sessionStorage.setItem('emerald_logged_in', 'true');
        sessionStorage.setItem('emerald_user_role', user.role);
        sessionStorage.setItem('emerald_username', user.username);

        setLoginUsername('');
        setLoginPassword('');
        setLoginError('');
      }
    } catch (error) {
      setLoginError(error.response?.data?.error || 'Invalid credentials');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/api/register`, { username: loginUsername, password: loginPassword });
      setSuccessMessage('Registration successful! You can now log in.');
      setIsRegistering(false);
      setLoginPassword('');
      setLoginUsername('');
    } catch (error) {
      setLoginError(error.response?.data?.error || 'Registration failed');
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUserRole('');
    setUsername('');
    setSelectedItem(null);
    setShowRestockConfirmModal(false);
    setShowSaleConfirmModal(false);
    setShowAuditReportModal(false);
    setActiveTab('home');
    setNotiFilter('all');
    sessionStorage.clear();
  };

  const openAddModal = () => {
    const activeCat = selectedMainCategory !== 'All' ? selectedMainCategory : 'Furniture';
    setProductForm({
      name: '',
      category: activeCat,
      item_code: '',
      brand: '',
      size_value: '',
      size_unit: 'cm',
      quantity: '',
      price: ''
    });
    setShowAddModal(true);
  };

  const handleAddAppliance = async (e) => {
    e.preventDefault();
    const formattedSize = productForm.size_value ? `${productForm.size_value} ${productForm.size_unit}` : '';
    try {
      await axios.post(`${API_URL}/api/inventory`, {
        name: productForm.name,
        category: productForm.category,
        item_code: productForm.item_code,
        brand: productForm.brand,
        size: formattedSize,
        quantity: Number(productForm.quantity),
        price: Number(productForm.price)
      });
      setShowAddModal(false);
      await fetchAppliances();
      notifyOtherTabs('inventory_updated');
      alert('Product added successfully!');
    } catch (error) {
      console.error('Error adding product:', error);
      alert(error.response?.data?.error || 'Failed to add item.');
    }
  };

  const handleAddIncident = async (e) => {
    e.preventDefault();
    if (!incidentForm.product_name) {
      alert('Please select a product to report!');
      return;
    }
    try {
      await axios.post(`${API_URL}/api/incidents`, {
        title: incidentForm.product_name,
        description: incidentForm.description,
        reported_by: username || 'User'
      });
      setShowIncidentModal(false);
      setIncidentForm({ category: 'Furniture', product_name: '', description: '' });
      await fetchIncidents();
      notifyOtherTabs('incidents_updated');
      alert('Incident report submitted to warehouse successfully!');
    } catch (error) {
      console.error('Error submitting incident:', error);
      alert('Failed to submit incident report.');
    }
  };

  const openAuditReportModal = (prefillOrder = null) => {
    const orderProduct = (prefillOrder?.appliance_name || '').trim();
    const matched = appliances.find(
      (a) => (a.name || '').trim().toLowerCase() === orderProduct.toLowerCase()
    );
    // Use the exact catalog name when found; otherwise keep the order's own product name
    const defaultProduct = matched ? matched.name : orderProduct;
    setAuditReportForm({
      anomaly_type: 'Restock Quantity Discrepancy',
      product_name: defaultProduct,
      reference_id: prefillOrder ? `Order #${prefillOrder.id}` : '',
      description: ''
    });
    setShowAuditReportModal(true);
  };

  const handleSubmitAuditReport = async (e) => {
    e.preventDefault();
    if (!auditReportForm.product_name) {
      alert('Please select a product name!');
      return;
    }
    try {
      await axios.post(`${API_URL}/api/audit-reports`, {
        product_name: auditReportForm.product_name,
        anomaly_type: auditReportForm.anomaly_type,
        reference_id: auditReportForm.reference_id,
        description: auditReportForm.description,
        reported_by: username || 'Audit'
      });
      setShowAuditReportModal(false);
      setAuditReportForm({
        anomaly_type: 'Restock Quantity Discrepancy',
        product_name: '',
        reference_id: '',
        description: ''
      });
      await fetchIncidents();
      notifyOtherTabs('incidents_updated');
      alert('Audit anomaly report sent to Admin for approval!');
    } catch (error) {
      console.error('Error submitting audit anomaly report:', error);
      const serverMsg = error.response?.data?.error;
      const statusCode = error.response?.status;
      if (serverMsg) {
        alert(`Failed to submit audit report (${statusCode}): ${serverMsg}`);
      } else if (statusCode) {
        alert(`Failed to submit audit report (HTTP ${statusCode}). Make sure the backend server is running with /api/audit-reports.`);
      } else {
        alert(`Failed to reach backend server (${error.message || 'Network Error'}). Make sure ${API_URL} is running with /api/audit-reports.`);
      }
    }
  };

  const handleUpdateIncidentStatus = async (incidentId, nextStatus) => {
    try {
      await axios.put(`${API_URL}/api/incidents/${incidentId}/status`, { status: nextStatus });
      await fetchIncidents();
      notifyOtherTabs('incidents_updated');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update status');
    }
  };

  const openCardModal = (item) => {
    setSelectedItem(item);
    setShowRestockConfirmModal(false);
    setShowSaleConfirmModal(false);
    setPurchaseQty(1);
    setEditFormData({ ...item });

    if (item.size) {
      const parts = item.size.split(' ');
      setEditSizeValue(parts[0] || '');
      setEditSizeUnit(parts[1] || 'cm');
    } else {
      setEditSizeValue('');
      setEditSizeUnit('cm');
    }
  };

  const handleOpenRestockVerification = () => {
    const isAuditInitiated = (userRole || '').toLowerCase() === 'audit';
    if (isAuditInitiated && !isItemLowStock(selectedItem)) {
      alert('Audit can only request restock for low stock items.');
      return;
    }
    if (!purchaseQty || Number(purchaseQty) <= 0) {
      alert('Please enter a valid restock quantity!');
      return;
    }
    setShowRestockConfirmModal(true);
  };

  const handleConfirmRestockRequest = async () => {
    const qtyNum = Number(purchaseQty);
    if (!selectedItem || qtyNum <= 0) return;
    const isAuditInitiated = (userRole || '').toLowerCase() === 'audit';
    if (isAuditInitiated && !isItemLowStock(selectedItem)) {
      alert('Audit can only request restock for low stock items.');
      return;
    }

    setIsSubmittingRestock(true);
    const totalPrice = qtyNum * Number(selectedItem.price);
    const initialStatus = isAuditInitiated ? 'Pending Admin Approval' : 'Pending Restock';

    try {
      await axios.post(`${API_URL}/api/orders`, {
        appliance_id: selectedItem.id,
        appliance_name: selectedItem.name,
        quantity: qtyNum,
        total_price: totalPrice,
        created_by: username || userRole,
        role: userRole,
        status: initialStatus
      });
      setShowRestockConfirmModal(false);
      setSelectedItem(null);
      await fetchOrders();
      notifyOtherTabs('orders_updated');
      alert(
        isAuditInitiated
          ? `Low-stock restock request for ${qtyNum}x ${selectedItem.name} sent to Admin for approval!`
          : `Restock request for ${qtyNum}x ${selectedItem.name} sent to warehouse successfully!`
      );
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to send restock request.');
    } finally {
      setIsSubmittingRestock(false);
    }
  };

  const handleAdminApproveAuditRestock = async (e, orderId) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    const actor = username || userRole;
    try {
      const response = await axios.put(`${API_URL}/api/orders/${orderId}/status`, {
        status: 'Pending Restock',
        approved_by: actor,
        username: actor
      });
      if (response.status === 200) {
        await Promise.all([fetchOrders(), fetchAppliances()]);
        notifyOtherTabs('orders_updated');
        alert(`Order #${orderId} approved by Admin and sent to Warehouse!`);
      }
    } catch (error) {
      console.error('Admin approval error:', error);
      alert(error.response?.data?.error || 'Failed to approve restock request.');
      fetchOrders();
    }
  };

  const handleAdminDeclineAuditRestock = async (e, orderId) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    const actor = username || userRole;
    try {
      const response = await axios.put(`${API_URL}/api/orders/${orderId}/status`, {
        status: 'Declined by Admin',
        approved_by: actor,
        username: actor
      });
      if (response.status === 200) {
        await fetchOrders();
        notifyOtherTabs('orders_updated');
        alert(`Order #${orderId} declined by Admin.`);
      }
    } catch (error) {
      console.error('Admin decline error:', error);
      alert(error.response?.data?.error || 'Failed to decline restock request.');
      fetchOrders();
    }
  };

  const handleOpenSaleVerification = () => {
    const qtyNum = Number(purchaseQty);
    if (!qtyNum || qtyNum <= 0) {
      alert('Please enter a valid quantity to buy!');
      return;
    }
    if (!selectedItem || qtyNum > Number(selectedItem.quantity)) {
      alert('Not enough stock available!');
      return;
    }
    setShowSaleConfirmModal(true);
  };

  const handleConfirmCustomerPurchase = async () => {
    const qtyNum = Number(purchaseQty);
    if (!selectedItem || qtyNum <= 0) return;
    if (qtyNum > Number(selectedItem.quantity)) {
      alert('Not enough stock available!');
      return;
    }

    setIsSubmittingSale(true);
    try {
      await axios.post(`${API_URL}/api/purchase`, {
        appliance_id: selectedItem.id,
        quantity: qtyNum,
        created_by: username || 'Staff'
      });
      setShowSaleConfirmModal(false);
      setSelectedItem(null);
      await Promise.all([fetchAppliances(), fetchPurchases()]);
      notifyOtherTabs('purchases_updated');
      alert(`Successfully processed sale of ${qtyNum}x ${selectedItem.name}! Recorded to history.`);
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to complete purchase.');
    } finally {
      setIsSubmittingSale(false);
    }
  };

  const handleUpdateOrderStatus = async (e, orderId, targetStatus) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    const actor = username || userRole;
    setOrders((prevOrders) =>
      prevOrders.map((ord) => {
        if (ord.id !== orderId) return ord;
        const patch = { status: targetStatus };
        if (targetStatus === 'Restock Received by Warehouse') patch.received_by_wh = actor;
        if (targetStatus === 'Shipping') patch.shipped_by = actor;
        return { ...ord, ...patch };
      })
    );

    try {
      const response = await axios.put(`${API_URL}/api/orders/${orderId}/status`, {
        status: targetStatus,
        username: actor
      });
      if (response.status === 200) {
        await Promise.all([fetchOrders(), fetchAppliances()]);
        notifyOtherTabs('orders_updated');
      }
    } catch (error) {
      console.error('Order status update error:', error);
      alert(error.response?.data?.error || 'Failed to update order status.');
      fetchOrders();
    }
  };

  const handleAdminReceiveShipping = async (e, orderId, orderedQty) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    const inputVal = prompt(`Enter actual physical quantity received (Ordered: ${orderedQty}):`, orderedQty);
    if (inputVal === null) return;

    const actualQty = Number(inputVal);
    if (isNaN(actualQty) || actualQty < 0) {
      alert('Please enter a valid quantity!');
      return;
    }

    try {
      const response = await axios.put(`${API_URL}/api/orders/${orderId}/status`, {
        status: 'Received by Admin',
        received_quantity: actualQty,
        username: username || userRole
      });
      if (response.status === 200) {
        await Promise.all([fetchOrders(), fetchAppliances()]);
        notifyOtherTabs('orders_updated');
        alert(`Stock verified and updated! Received: ${actualQty} unit(s).`);
      }
    } catch (error) {
      console.error('Order verification error:', error);
      alert(error.response?.data?.error || 'Failed to update order status.');
      fetchOrders();
    }
  };

  const handleResolveDiscrepancy = async (orderId) => {
    try {
      await axios.put(`${API_URL}/api/orders/${orderId}/discrepancy`, {
        note: 'Resolved',
        username: username || userRole
      });
      await fetchOrders();
      notifyOtherTabs('orders_updated');
    } catch (error) {
      console.error('Resolve discrepancy error:', error);
      alert(error.response?.data?.error || 'Failed to resolve discrepancy.');
      fetchOrders();
    }
  };

  const handleAdminSaveEdit = async () => {
    try {
      const formattedSize = editSizeValue ? `${editSizeValue} ${editSizeUnit}` : '';
      const updatedPayload = { ...editFormData, size: formattedSize };

      await axios.put(`${API_URL}/api/inventory/${selectedItem.id}`, updatedPayload);
      setSelectedItem(null);
      await fetchAppliances();
      notifyOtherTabs('inventory_updated');
      alert('Item updated successfully!');
    } catch (error) {
      alert('Failed to update item.');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this item?')) {
      await axios.delete(`${API_URL}/api/inventory/${id}`);
      setSelectedItem(null);
      await fetchAppliances();
      notifyOtherTabs('inventory_updated');
    }
  };

  const handleUpdateUserRole = async (userId, newRole) => {
    try {
      await axios.put(`${API_URL}/api/users/${userId}/role`, { role: newRole });
      await fetchUsers();
      notifyOtherTabs('users_updated');
      alert('User role updated successfully!');
    } catch (error) {
      alert('Failed to update user role.');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await axios.delete(`${API_URL}/api/users/${userId}`);
        await fetchUsers();
        notifyOtherTabs('users_updated');
        alert('User deleted successfully!');
      } catch (error) {
        alert('Failed to delete user.');
      }
    }
  };

  const filteredAppliances = appliances.filter((item) => {
    const matchesMain = selectedMainCategory === 'All' || item.category === selectedMainCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.item_code && item.item_code.toLowerCase().includes(search.toLowerCase())) ||
      (item.brand && item.brand.toLowerCase().includes(search.toLowerCase()));

    return matchesMain && matchesSearch;
  });

  const pendingAdminApprovalRestocks = orders.filter((order) =>
    isPendingAdminApprovalStatus(order.status)
  );

  const pendingAdminApprovalAuditReports = incidents.filter(
    (inc) => inc.status === 'Pending Admin Review'
  );

  const visibleOrders = userRole === 'warehouse'
    ? orders.filter((order) => !isPendingAdminApprovalStatus(order.status) && !isDeclinedStatus(order.status))
    : orders;

  const pendingRestocks = visibleOrders.filter((order) => {
    const st = (order.status || '').trim().toLowerCase();
    return st === 'pending restock' || st === '';
  });

  const onProcessRestocks = visibleOrders.filter((order) => {
    const st = (order.status || '').trim().toLowerCase();
    return st === 'restock received by warehouse';
  });

  const toShipRestocks = visibleOrders.filter((order) => {
    const st = (order.status || '').trim().toLowerCase();
    return st === 'shipping';
  });

  const successfulRestocks = visibleOrders.filter((order) => {
    const st = (order.status || '').trim().toLowerCase();
    return st === 'received by admin';
  });

  const visibleIncidents = userRole === 'warehouse'
    ? incidents.filter(
        (inc) => inc.status === 'Escalated to Warehouse' || inc.status === 'Resolved'
      )
    : incidents;

  const openIncidents = visibleIncidents.filter((inc) => inc.status !== 'Resolved');

  const adminBadgeCount = pendingAdminApprovalRestocks.length + pendingRestocks.length + onProcessRestocks.length + toShipRestocks.length + openIncidents.length;
  const warehouseBadgeCount = pendingRestocks.length + onProcessRestocks.length + toShipRestocks.length + openIncidents.length;
  const auditBadgeCount = pendingAdminApprovalRestocks.length + pendingRestocks.length + onProcessRestocks.length + toShipRestocks.length + openIncidents.length;

  const totalNotificationBadge =
    userRole === 'admin'
      ? adminBadgeCount
      : userRole === 'warehouse'
        ? warehouseBadgeCount
        : auditBadgeCount;

  const globalBackgroundStyle = {
    backgroundImage: `linear-gradient(rgba(11, 15, 12, 0.72), rgba(11, 15, 12, 0.82)), url(${process.env.PUBLIC_URL}/emerald-bg.png)`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    backgroundRepeat: 'no-repeat'
  };

  if (!isLoggedIn) {
    return (
      <div className="login-container auth-background" style={globalBackgroundStyle}>
        <form onSubmit={isRegistering ? handleRegister : handleLogin} className="login-card">
          <h2>Emerald System</h2>
          <p>{isRegistering ? 'Create a new account' : 'Please log in'}</p>
          {loginError && <div className="error-message">{loginError}</div>}
          {successMessage && <div className="success-message">{successMessage}</div>}

          <div className="form-group">
            <label>Username</label>
            <input type="text" value={loginUsername} onChange={(e) => setLoginUsername(e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required />
          </div>

          <button type="submit" className="btn-login">{isRegistering ? 'Register' : 'Log In'}</button>

          <div className="login-toggle-wrapper">
            <button type="button" className="toggle-link-btn" onClick={() => { setIsRegistering(!isRegistering); setLoginError(''); setSuccessMessage(''); }}>
              {isRegistering ? 'Already have an account? Log in' : "Don't have an account? Register"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="app-layout" style={globalBackgroundStyle}>
      <style>{`
        .no-spinner::-webkit-outer-spin-button,
        .no-spinner::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .no-spinner {
          -moz-appearance: textfield;
          appearance: textfield;
        }
        .hamburger-toggle-btn {
          width: 40px;
          height: 38px;
          border-radius: 8px;
          border: 1px solid rgba(129, 199, 132, 0.35);
          background-color: rgba(16, 28, 21, 0.92);
          color: #81c784;
          font-size: 20px;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background-color 0.2s ease, border-color 0.2s ease;
          flex-shrink: 0;
        }
        .hamburger-toggle-btn:hover {
          background-color: rgba(129, 199, 132, 0.18);
          border-color: #81c784;
        }
        .sidebar-header-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .header-title-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
      `}</style>

      {/* SIDEBAR NAVIGATION */}
      {isSidebarOpen && (
        <div className="sidebar-container">
          <div>
            <div className="sidebar-header-top">
              <h2 className="sidebar-brand" style={{ margin: 0 }}>Emerald System</h2>
              <button
                type="button"
                className="hamburger-toggle-btn"
                onClick={() => setIsSidebarOpen(false)}
                title="Hide side menu"
                aria-label="Hide side menu"
              >
                ☰
              </button>
            </div>
            <div className="sidebar-user-badge">
              Logged as: <strong>{userRole.toUpperCase()}</strong> ({username})
            </div>

            <div className="sidebar-nav-links">
              <button
                onClick={() => navigateToTab('home')}
                className={`nav-link ${activeTab === 'home' ? 'active' : ''}`}
              >
                <span> Home</span>
              </button>

              {userRole !== 'guest' && (
                <button
                  onClick={() => navigateToTab('dashboard')}
                  className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
                >
                  <span> Dashboard</span>
                </button>
              )}

              {(userRole === 'admin' || userRole === 'warehouse' || userRole === 'audit') && (
                <button
                  onClick={() => navigateToTab('notifications', 'all')}
                  className={`nav-link ${activeTab === 'notifications' ? 'active' : ''}`}
                >
                  <span> Notification</span>
                  {totalNotificationBadge > 0 && <span className="badge badge-red">{totalNotificationBadge}</span>}
                </button>
              )}

              {(userRole === 'staff' || userRole === 'admin' || userRole === 'audit') && (
                <button
                  onClick={() => navigateToTab('history')}
                  className={`nav-link ${activeTab === 'history' ? 'active' : ''}`}
                >
                  <span> Purchase History</span>
                  {unseenPurchasesCount > 0 && <span className="badge badge-blue">{unseenPurchasesCount}</span>}
                </button>
              )}

              {(userRole === 'admin' || userRole === 'audit') && (
                <button
                  onClick={() => navigateToTab('roles')}
                  className={`nav-link ${activeTab === 'roles' ? 'active' : ''}`}
                >
                  <span> Role Management</span>
                </button>
              )}

              {userRole === 'admin' && (
                <button
                  onClick={() => navigateToTab('services')}
                  className={`nav-link ${activeTab === 'services' ? 'active' : ''}`}
                >
                  <span> Services</span>
                </button>
              )}
            </div>
          </div>

          <div>
            <button onClick={handleLogout} className="btn-logout">
              Logout
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <div className="main-content-area">
        <div className="page-header">
          <div className="header-title-row">
            {!isSidebarOpen && (
              <button
                type="button"
                className="hamburger-toggle-btn"
                onClick={() => setIsSidebarOpen(true)}
                title="Show side menu"
                aria-label="Show side menu"
              >
                ☰
              </button>
            )}
            <h1 style={{ margin: 0 }}>Emerald Mini Depot Purchase and Management System</h1>
          </div>
          <p>Welcome back, {username}!</p>
        </div>

        {userRole === 'admin' && pendingAdminApprovalRestocks.length > 0 && !(activeTab === 'notifications' && notiFilter === 'restocks') && (
          <div className="admin-approval-banner">
            <div>
              <strong>🔔 Admin Approval Needed:</strong> {pendingAdminApprovalRestocks.length} low-stock restock request(s) from Audit waiting for your approval before going to Warehouse.
            </div>
            <button
              type="button"
              className="btn-wf-amber"
              onClick={() => navigateToTab('notifications', 'restocks')}
            >
              Review in Notifications
            </button>
          </div>
        )}

        {userRole === 'admin' && pendingAdminApprovalAuditReports.length > 0 && !(activeTab === 'notifications' && notiFilter === 'incidents') && (
          <div className="admin-approval-banner">
            <div>
              <strong>🚨 Audit Report Approval Needed:</strong> {pendingAdminApprovalAuditReports.length} anomaly report(s) from Audit waiting for your review before escalating to Warehouse.
            </div>
            <button
              type="button"
              className="btn-wf-amber"
              onClick={() => navigateToTab('notifications', 'incidents')}
            >
              Review in Notifications
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <div className="tab-content">
            <div className="category-selection-container">
              <div className="main-category-banner">
                SELECT INVENTORY CATEGORY
              </div>

              <div className="category-grid">
                <div
                  className={`category-card ${selectedMainCategory === 'All' ? 'active' : ''}`}
                  onClick={() => setSelectedMainCategory('All')}
                >
                  <span className="cat-icon">📦</span>
                  <span>All Categories</span>
                </div>
                {categoriesList.map((mainCat) => (
                  <div
                    key={mainCat}
                    className={`category-card ${selectedMainCategory === mainCat ? 'active' : ''}`}
                    onClick={() => setSelectedMainCategory(mainCat)}
                  >
                    <span className="cat-icon">{mainCat === 'Furniture' ? '🛋️' : mainCat === 'Storage and Organizer' ? '📦' : '🔌'}</span>
                    <span>{mainCat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="toolbar-container">
              <input type="text" className="search-input" placeholder="Search product" value={search} onChange={(e) => setSearch(e.target.value)} />

              {userRole === 'admin' && (
                <button className="btn-add" onClick={openAddModal}>
                  + Add New Product
                </button>
              )}
            </div>

            <h3 className="section-title">Product Catalog ({selectedMainCategory})</h3>

            <div className="product-grid">
              {filteredAppliances.length > 0 ? (
                filteredAppliances.map((item) => {
                  const isLowStock = isItemLowStock(item);
                  return (
                    <div key={item.id} className="product-card" onClick={() => openCardModal(item)}>
                      {isLowStock && <span className="low-stock-badge" title="Low Stock (50 or below)">!</span>}
                      <div className="product-name">{item.name}</div>

                      <div className="product-specs-list">
                        {item.brand && <div className="spec-row"><span className="spec-label">Brand:</span> <span className="spec-val">{item.brand}</span></div>}
                        {item.size && <div className="spec-row"><span className="spec-label">Size:</span> <span className="spec-val">{item.size}</span></div>}
                        {item.class && <div className="spec-row"><span className="spec-label">Class:</span> <span className="spec-val">{item.class}</span></div>}
                      </div>

                      <div className="product-price">₱{Number(item.price).toFixed(2)}</div>
                      <div className="product-stock" style={{ color: isLowStock ? '#ef4444' : '#9ca3af' }}>
                        Stock: {item.quantity} {isLowStock && '(Low Stock!)'}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty-state">No products found in this category</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'dashboard' && userRole !== 'guest' && (
          <div className="tab-content">
            <div className="dashboard-overview-card">
              <h3>Dashboard Overview</h3>
              <div className="services-grid">
                {(userRole === 'admin' || userRole === 'audit') && (
                  <>
                    <div className="service-card">
                      <h4>📦 Total Products</h4>
                      <p className="metric-value">{appliances.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>📋 Total Orders</h4>
                      <p className="metric-value">{orders.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>🛒 Total Sales</h4>
                      <p className="metric-value">{purchases.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>⚠️ Incidents Reports</h4>
                      <p className="metric-value metric-crimson">{openIncidents.length}</p>
                    </div>
                  </>
                )}
                {userRole === 'staff' && (
                  <>
                    <div className="service-card">
                      <h4>📦 Total Products</h4>
                      <p className="metric-value">{appliances.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>🛒 Total Purchases Recorded</h4>
                      <p className="metric-value">{purchases.length}</p>
                    </div>
                  </>
                )}
                {userRole === 'warehouse' && (
                  <>
                    <div className="service-card">
                      <h4>⏳ Pending Restocks</h4>
                      <p className="metric-value metric-amber">{pendingRestocks.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>⚙️ On Process</h4>
                      <p className="metric-value metric-amber">{onProcessRestocks.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>🚚 To Ship (In Transit)</h4>
                      <p className="metric-value">{toShipRestocks.length}</p>
                    </div>
                    <div className="service-card">
                      <h4>✅ Successful Restocks</h4>
                      <p className="metric-value">{successfulRestocks.length}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'roles' && (userRole === 'admin' || userRole === 'audit') && (
          <div className="tab-content">
            <div className="table-container-card">
              <h3>👥 User Role Management</h3>
              {systemUsers.length > 0 ? (
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Username</th>
                        <th>Current Role</th>
                        {userRole === 'admin' && <th>Change Role</th>}
                        {userRole === 'admin' && <th>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {systemUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="table-muted">#{u.id}</td>
                          <td className="table-bold">{u.username}</td>
                          <td>
                            <span
                              className={`role-badge role-${u.role}`}
                              style={u.role === 'guest' ? { background: '#6b7280' } : undefined}
                            >
                              {u.role}
                            </span>
                          </td>
                          {userRole === 'admin' && (
                            <td>
                              <select
                                value={u.role}
                                onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                                className="dropdown-input role-select"
                              >
                                <option value="admin">Admin</option>
                                <option value="warehouse">Warehouse</option>
                                <option value="guest">Guest</option>
                                <option value="staff">Staff</option>
                                <option value="audit">Audit</option>
                              </select>
                            </td>
                          )}
                          {userRole === 'admin' && (
                            <td>
                              <button
                                onClick={() => handleDeleteUser(u.id)}
                                className="btn-table-delete"
                              >
                                Delete User
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="no-notifications">No users found.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && (userRole === 'staff' || userRole === 'admin' || userRole === 'audit') && (
          <div className="tab-content">
            <div className="table-container-card">
              <h3>🛒 Customer Purchase History</h3>
              {purchases.length > 0 ? (
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Item Name</th>
                        <th>Qty</th>
                        <th>Total Price</th>
                        <th>Processed By</th>
                        <th>Date / Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchases.map((p) => {
                        const isNewRow = Number(p.id || 0) > lastSeenPurchaseId;
                        return (
                          <tr key={p.id}>
                            <td className="table-muted">
                              #{p.id}
                              {isNewRow && (
                                <span
                                  className="badge badge-blue"
                                  style={{ marginLeft: '6px' }}
                                >
                                  NEW
                                </span>
                              )}
                            </td>
                            <td className="table-bold">{p.appliance_name}</td>
                            <td>{p.quantity}</td>
                            <td className="table-emerald">₱{Number(p.total_price).toFixed(2)}</td>
                            <td className="table-muted">{p.purchased_by}</td>
                            <td className="table-muted text-sm">{p.created_at ? new Date(p.created_at).toLocaleString() : 'N/A'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="no-notifications">No purchase records found yet.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (userRole === 'admin' || userRole === 'warehouse' || userRole === 'audit') && (
          <div className="tab-content">
            <div className="notification-section">
              <div className="sub-chips-row">
                <button className={`sub-chip ${notiFilter === 'all' ? 'active' : ''}`} onClick={() => setNotiFilter('all')}>All Notifications</button>
                <button className={`sub-chip ${notiFilter === 'restocks' ? 'active' : ''}`} onClick={() => setNotiFilter('restocks')}>
                  🚚 Restock Requests{' '}
                  {(pendingRestocks.length + (userRole === 'admin' ? pendingAdminApprovalRestocks.length : 0)) > 0 &&
                    `(${pendingRestocks.length + (userRole === 'admin' ? pendingAdminApprovalRestocks.length : 0)})`}
                </button>
                <button className={`sub-chip ${notiFilter === 'incidents' ? 'active' : ''}`} onClick={() => setNotiFilter('incidents')}>🚨 Incident Reports {openIncidents.length > 0 && `(${openIncidents.length})`}</button>
              </div>

              {userRole === 'admin' && pendingAdminApprovalRestocks.length > 0 && notiFilter !== 'incidents' && (
                <div className="admin-approval-banner">
                  <div>
                    <strong>🔔 Pending Admin Approval ({pendingAdminApprovalRestocks.length}):</strong> Audit restock request(s) below require your approval before moving to Warehouse.
                  </div>
                </div>
              )}

              {userRole === 'admin' && pendingAdminApprovalAuditReports.length > 0 && notiFilter !== 'restocks' && (
                <div className="admin-approval-banner">
                  <div>
                    <strong>🚨 Pending Audit Report Approval ({pendingAdminApprovalAuditReports.length}):</strong> Audit anomaly report(s) below require your review before escalating to Warehouse.
                  </div>
                </div>
              )}

              {(notiFilter === 'all' || notiFilter === 'incidents') && (
                <>
                  <div className="section-header-row">
                    <h3>🚨 Incident & Audit Reports</h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    </div>
                  </div>

                  <div className="incident-list-container">
                    {visibleIncidents.length > 0 ? (
                      visibleIncidents.map((inc) => {
                        const isResolved = inc.status === 'Resolved';
                        const isPendingAdmin = inc.status === 'Pending Admin Review';
                        const displayStatus = isPendingAdmin ? 'Awaiting Admin Approval' : inc.status;
                        const pillClass = isResolved
                          ? 'pill-emerald'
                          : inc.status === 'Escalated to Warehouse'
                            ? 'pill-emerald'
                            : 'pill-amber';

                        return (
                          <div key={inc.id} className={`incident-card ${isResolved ? 'incident-resolved' : 'incident-open'}`}>
                            <div>
                              <div className="incident-title-row">
                                <strong>Product: {inc.title}</strong>
                                <span className={`status-pill ${pillClass}`}>
                                  {displayStatus}
                                </span>
                              </div>
                              <p className="incident-desc"><strong>Issue:</strong> {inc.description}</p>
                              <small className="incident-reporter">Reported by: <strong>{inc.reported_by}</strong></small>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              {userRole === 'admin' && isPendingAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateIncidentStatus(inc.id, 'Escalated to Warehouse')}
                                  className="btn-wf-amber"
                                >
                                  Approve & Send to WH
                                </button>
                              )}
                              {userRole === 'admin' && !isResolved && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateIncidentStatus(inc.id, 'Resolved')}
                                  className="btn-resolve"
                                >
                                  Mark as Resolved
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="no-notifications empty-box">
                        {userRole === 'warehouse'
                          ? 'No incident reports escalated to Warehouse yet.'
                          : 'No incident reports found.'}
                      </p>
                    )}
                  </div>
                </>
              )}

              {(notiFilter === 'all' || notiFilter === 'restocks') && (
                <div className="table-container-card">
                  <h3>🚚 Shipping Tracker</h3>
                  {visibleOrders.length > 0 ? (
                    <div className="table-responsive">
                      <table>
                        <thead>
                          <tr>
                            <th>ID, Date & Time</th>
                            <th>Item & Qty</th>
                            <th>Total Price</th>
                            <th>Shipping Process</th>
                            <th>Status</th>
                            <th>Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(showAllOrders ? visibleOrders : visibleOrders.slice(0, ORDERS_PREVIEW_COUNT)).map((order) => {
                            const rawStatus = order.status ? order.status.trim() : 'Pending Restock';
                            const statusLower = rawStatus.toLowerCase();

                            const isPendingAdminApproval = isPendingAdminApprovalStatus(rawStatus);
                            const isDeclined = isDeclinedStatus(rawStatus);
                            const isPending = statusLower === 'pending restock' || statusLower === '';
                            const isReceivedByWarehouse = statusLower === 'restock received by warehouse';
                            const isShipping = statusLower === 'shipping';
                            const isCompleted = statusLower === 'received by admin';

                            const receivedNum = order.received_quantity ?? order.quantity;
                            const hasDiscrepancy = isCompleted && Number(receivedNum) !== Number(order.quantity);
                            const isDiscrepancyResolved = hasDiscrepancy && Boolean(order.discrepancy_resolved_at);

                            const currentRole = (userRole || '').toLowerCase();

                            const isExpanded = Boolean(expandedOrders[order.id]);

                            return (
                              <React.Fragment key={order.id}>
                              <tr>
                                <td>
                                  <span className="table-muted">#{order.id}</span>
                                  <div className="table-muted text-sm">{order.created_at ? new Date(order.created_at).toLocaleDateString() : 'N/A'}</div>
                                  <div className="table-muted text-sm">{order.created_at ? new Date(order.created_at).toLocaleTimeString() : ''}</div>
                                </td>
                                <td>
                                  <div className="table-bold">{order.appliance_name}</div>
                                  <div className="text-sm table-muted">Ordered: {order.quantity} | Received: {isCompleted ? receivedNum : '—'}</div>
                                  {hasDiscrepancy && !isDiscrepancyResolved && (
                                    <div className="text-sm metric-amber" style={{ fontWeight: 600 }}>
                                      ⚠️ Discrepancy: {Number(receivedNum) - Number(order.quantity)} unit(s)
                                      {['admin', 'audit'].includes((userRole || '').toLowerCase()) && (
                                        <div style={{ marginTop: '6px' }}>
                                          <button
                                            type="button"
                                            onClick={() => handleResolveDiscrepancy(order.id)}
                                            className="btn-wf-emerald"
                                          >
                                            Resolve
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  {isDiscrepancyResolved && (
                                    <div
                                      className="text-sm wf-label-emerald"
                                      style={{ fontWeight: 600, marginTop: '4px' }}
                                      title={`Resolved by ${order.discrepancy_resolved_by} on ${new Date(order.discrepancy_resolved_at).toLocaleString()}`}
                                    >
                                      ✅ Resolved
                                    </div>
                                  )}
                                </td>
                                <td className="table-emerald">₱{Number(order.total_price).toFixed(2)}</td>
                                <td>
                                  <div className="progress-steps-container">
                                    <div className={`p-step ${isPending || isReceivedByWarehouse || isShipping || isCompleted ? 'completed' : ''}`} title="Approved & Sent to WH">1</div>
                                    <div className="p-line"></div>
                                    <div className={`p-step ${isReceivedByWarehouse || isShipping || isCompleted ? 'completed' : ''}`} title="Processing / Received by WH">2</div>
                                    <div className="p-line"></div>
                                    <div className={`p-step ${isShipping || isCompleted ? 'completed' : ''}`} title="Dispatch / In Transit">3</div>
                                    <div className="p-line"></div>
                                    <div className={`p-step ${isCompleted ? 'completed' : ''}`} title="Delivered / Received by Admin">4</div>
                                  </div>
                                  <div className="progress-label">
                                    {isPendingAdminApproval && 'Pending Admin Approval'}
                                    {isDeclined && 'Declined by Admin'}
                                    {isPending && 'Pending'}
                                    {isReceivedByWarehouse && 'Processing'}
                                    {isShipping && 'In Transit (Dispatch)'}
                                    {isCompleted && 'Delivered'}
                                  </div>
                                </td>
                                <td>
                                  {currentRole === 'warehouse' && (
                                    <div>
                                      {isPending && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleUpdateOrderStatus(e, order.id, 'Restock Received by Warehouse')}
                                          className="btn-wf-amber"
                                        >
                                          Receive Purchase
                                        </button>
                                      )}
                                      {isReceivedByWarehouse && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleUpdateOrderStatus(e, order.id, 'Shipping')}
                                          className="btn-wf-emerald"
                                        >
                                          Shipping
                                        </button>
                                      )}
                                      {isShipping && <span className="wf-label-emerald"> 🚚 In Transit to Admin</span>}
                                      {isCompleted && <span className="wf-label-emerald">✅ Delivered</span>}
                                    </div>
                                  )}

                                  {currentRole === 'admin' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                                      {isPendingAdminApproval && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={(e) => handleAdminApproveAuditRestock(e, order.id)}
                                            className="btn-wf-emerald"
                                          >
                                            Approve & Send to WH
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => handleAdminDeclineAuditRestock(e, order.id)}
                                            className="btn-table-delete"
                                          >
                                            Decline
                                          </button>
                                        </>
                                      )}
                                      {isDeclined && <span className="wf-label-amber">❌ Declined by Admin</span>}
                                      {isPending && <span className="wf-label-amber">⌛ Sent to Warehouse</span>}
                                      {isReceivedByWarehouse && <span className="wf-label-emerald">📦 Processing by WH</span>}
                                      {isShipping && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleAdminReceiveShipping(e, order.id, order.quantity)}
                                          className="btn-wf-emerald"
                                        >
                                          Receive Shipping
                                        </button>
                                      )}
                                      {isCompleted && <span className="wf-label-emerald">✅ Stock Delivered</span>}
                                    </div>
                                  )}

                                  {currentRole === 'audit' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                                      {isPendingAdminApproval && <span className="wf-label-amber">⌛ Waiting for Admin Approval</span>}
                                      {isDeclined && <span className="wf-label-amber">❌ Declined by Admin</span>}
                                      {isPending && <span className="wf-label-emerald">📤 Approved — Sent to Warehouse</span>}
                                      {isReceivedByWarehouse && <span className="wf-label-emerald">📦 Processing by WH</span>}
                                      {isShipping && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleAdminReceiveShipping(e, order.id, order.quantity)}
                                          className="btn-wf-emerald"
                                        >
                                          Receive Shipping
                                        </button>
                                      )}
                                      {isCompleted && <span className="wf-label-emerald">✅ Stock Delivered</span>}
                                      <button
                                        type="button"
                                        onClick={() => openAuditReportModal(order)}
                                        className="btn-cancel"
                                        style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                                      >
                                        Report to Admin
                                      </button>
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    onClick={() => toggleOrderDetails(order.id)}
                                    className="btn-cancel"
                                    style={{ padding: '4px 10px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                                  >
                                    {isExpanded ? 'View less ▲' : 'View more ▼'}
                                  </button>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr>
                                  <td colSpan={6}>
                                    <div
                                      className="text-sm"
                                      style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px', padding: '6px 4px 10px' }}
                                    >
                                      <span><strong>Requested By:</strong> {order.created_by || 'Admin'}</span>
                                      <span><strong>Received by WH:</strong> {order.received_by_wh || 'Pending'}</span>
                                      <span><strong>Shipped By:</strong> {order.shipped_by || 'Pending'}</span>
                                      <span><strong>Received By:</strong> {order.received_by_admin_user || 'Pending'}</span>
                                    </div>
                                  </td>
                                </tr>
                              )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                      {visibleOrders.length > ORDERS_PREVIEW_COUNT && (
                        <div style={{ textAlign: 'center', marginTop: '14px' }}>
                          <button
                            type="button"
                            onClick={() => setShowAllOrders((v) => !v)}
                            className="btn-wf-emerald"
                          >
                            {showAllOrders
                              ? 'Show less'
                              : 'View more'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="no-notifications">No active restock requests.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'services' && userRole === 'admin' && (
          <div className="tab-content">
            <div className="services-section">
              <h3>Emerald System Services</h3>
              <div className="services-grid services-grid-cols">
                <div className="service-card">
                  <h4 className="service-card-title">📦 Inventory Management</h4>
                  <p className="service-card-desc">Track stock levels and catalog items in real time.</p>
                </div>
                <div className="service-card">
                  <h4 className="service-card-title">🚚 Order Processing</h4>
                  <p className="service-card-desc">Streamline and monitor restocks across roles seamlessly.</p>
                </div>
                <div className="service-card">
                  <h4 className="service-card-title">👥 User Roles & Access</h4>
                  <p className="service-card-desc">Oversee admin, warehouse, staff, and audit permissions securely.</p>
                </div>
                <div className="service-card">
                  <h4 className="service-card-title">🚨 System Incident Logs</h4>
                  <p className="service-card-desc">File and manage incident reports sent directly to the warehouse.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {showAuditReportModal && (
          <div className="modal-overlay" onClick={() => setShowAuditReportModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>Send Anomaly Report to Admin</h2>
              <form onSubmit={handleSubmitAuditReport}>
                <div className="modal-inputs">
                  <label>Anomaly Type</label>
                  <select
                    value={auditReportForm.anomaly_type}
                    onChange={(e) => setAuditReportForm({ ...auditReportForm, anomaly_type: e.target.value })}
                    className="dropdown-input"
                  >
                    {anomalyTypesList.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>

                  <label>Product Name</label>
                  <select
                    value={auditReportForm.product_name}
                    onChange={(e) => setAuditReportForm({ ...auditReportForm, product_name: e.target.value })}
                    className="dropdown-input"
                    required
                  >
                    <option value="">-- Select Product --</option>
                    {auditReportForm.product_name &&
                      !appliances.some((item) => item.name === auditReportForm.product_name) && (
                        <option value={auditReportForm.product_name}>{auditReportForm.product_name}</option>
                      )}
                    {appliances.map((item) => (
                      <option key={item.id} value={item.name}>
                        {item.name} {item.brand ? `(${item.brand})` : ''}
                      </option>
                    ))}
                  </select>

                  <label>Order / Record Reference</label>
                  <input
                    type="text"
                    placeholder="e.g. Order #12"
                    value={auditReportForm.reference_id}
                    onChange={(e) => setAuditReportForm({ ...auditReportForm, reference_id: e.target.value })}
                  />

                  <label>Audit Findings & Details</label>
                  <textarea
                    rows="4"
                    placeholder=""
                    value={auditReportForm.description}
                    onChange={(e) => setAuditReportForm({ ...auditReportForm, description: e.target.value })}
                    required
                  />
                </div>

                <div className="action-buttons">
                  <button type="submit" className="btn-add btn-amber">Submit for Admin Approval</button>
                  <button type="button" className="btn-cancel" onClick={() => setShowAuditReportModal(false)}>Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showIncidentModal && (
          <div className="modal-overlay" onClick={() => setShowIncidentModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>Report an Incident</h2>
              <form onSubmit={handleAddIncident}>
                <div className="modal-inputs">
                  <label>Category</label>
                  <select
                    value={incidentForm.category}
                    onChange={(e) => {
                      const newCat = e.target.value;
                      const firstItemOfCat = appliances.find(i => i.category === newCat);
                      setIncidentForm({
                        ...incidentForm,
                        category: newCat,
                        product_name: firstItemOfCat ? firstItemOfCat.name : ''
                      });
                    }}
                    className="dropdown-input"
                  >
                    {categoriesList.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>

                  <label>Product Name</label>
                  <select
                    value={incidentForm.product_name}
                    onChange={(e) => setIncidentForm({ ...incidentForm, product_name: e.target.value })}
                    className="dropdown-input"
                    required
                  >
                    <option value="">-- Select Product --</option>
                    {appliances
                      .filter(item => item.category === incidentForm.category)
                      .map(item => (
                        <option key={item.id} value={item.name}>{item.name} {item.brand ? `(${item.brand})` : ''}</option>
                      ))
                    }
                  </select>

                  <label>Description (Damaged, Missing, etc.)</label>
                  <textarea
                    rows="4"
                    value={incidentForm.description}
                    onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })}
                    required
                  />
                </div>

                <div className="action-buttons">
                  <button type="submit" className="btn-add btn-crimson">Submit Report</button>
                  <button type="button" className="btn-cancel" onClick={() => setShowIncidentModal(false)}>Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showAddModal && (
          <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>Add New Product</h2>
              <form onSubmit={handleAddAppliance}>
                <div className="modal-inputs">
                  <label>Product Name</label>
                  <input type="text" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required />

                  <label>Category</label>
                  <select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} className="dropdown-input">
                    {categoriesList.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>

                  <label>Brand</label>
                  <input type="text" value={productForm.brand} onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })} />

                  <label>Size</label>
                  <div className="size-inputs-row">
                    <input
                      type="text"
                      placeholder="e.g. 40"
                      value={productForm.size_value}
                      onChange={(e) => setProductForm({ ...productForm, size_value: e.target.value })}
                    />
                    <select
                      value={productForm.size_unit}
                      onChange={(e) => setProductForm({ ...productForm, size_unit: e.target.value })}
                      className="dropdown-input unit-select"
                    >
                      <option value="cm">cm</option>
                      <option value="inches">inches</option>
                    </select>
                  </div>

                  <label>Quantity</label>
                  <input type="number" value={productForm.quantity} onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })} required />

                  <label>Price (₱)</label>
                  <input type="number" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} required />
                </div>

                <div className="action-buttons">
                  <button type="submit" className="btn-add">Save Product</button>
                  <button type="button" className="btn-cancel" onClick={() => setShowAddModal(false)}>Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {selectedItem && (
          <div className="modal-overlay" onClick={() => { setSelectedItem(null); setShowRestockConfirmModal(false); setShowSaleConfirmModal(false); }}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>{selectedItem.name}</h2>

              {userRole === 'admin' ? (
                <div className="modal-inputs">
                  <h4>Edit Item Information</h4>
                  <label>Name</label>
                  <input type="text" value={editFormData.name || ''} onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })} />

                  <label>Category</label>
                  <select value={editFormData.category || 'Furniture'} onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })} className="dropdown-input">
                    {categoriesList.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>

                  <label>Brand</label>
                  <input type="text" value={editFormData.brand || ''} onChange={(e) => setEditFormData({ ...editFormData, brand: e.target.value })} />

                  <label>Size</label>
                  <div className="size-inputs-row">
                    <input
                      type="text"
                      placeholder="e.g. 40"
                      value={editSizeValue}
                      onChange={(e) => setEditSizeValue(e.target.value)}
                    />
                    <select
                      value={editSizeUnit}
                      onChange={(e) => setEditSizeUnit(e.target.value)}
                      className="dropdown-input unit-select"
                    >
                      <option value="cm">cm</option>
                      <option value="inches">inches</option>
                    </select>
                  </div>

                  <label>Quantity (Stock)</label>
                  <input type="number" value={editFormData.quantity || 0} onChange={(e) => setEditFormData({ ...editFormData, quantity: e.target.value })} />

                  <label>Price (₱)</label>
                  <input type="number" step="0.01" value={editFormData.price || 0} onChange={(e) => setEditFormData({ ...editFormData, price: e.target.value })} />

                  <div className="action-buttons" style={{ marginTop: '14px' }}>
                    <button className="btn-save btn-blue" onClick={handleAdminSaveEdit}>Save Changes</button>
                    <button className="btn-delete" onClick={() => handleDelete(selectedItem.id)}>Delete Item</button>
                    <button className="btn-cancel" onClick={() => setSelectedItem(null)}>Close</button>
                  </div>
                </div>
              ) : userRole === 'staff' ? (
                <div>
                  <p><strong>Brand:</strong> {selectedItem.brand}</p>
                  <p><strong>Category:</strong> {selectedItem.category}</p>
                  <p><strong>Size:</strong> {selectedItem.size || 'N/A'}</p>
                  <p><strong>Price:</strong> ₱{Number(selectedItem.price).toFixed(2)}</p>
                  <p><strong>Stock Available:</strong> {selectedItem.quantity}</p>

                  <div
                    style={{
                      marginTop: '16px',
                      padding: '16px',
                      borderRadius: '10px',
                      background: 'linear-gradient(145deg, rgba(16, 28, 21, 0.95), rgba(11, 18, 14, 0.98))',
                      border: '1px solid rgba(129, 199, 132, 0.35)',
                      boxShadow: '0 6px 18px rgba(0, 0, 0, 0.35)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <h4 style={{ margin: 0, color: '#81c784', fontSize: '15px', letterSpacing: '0.3px' }}>
                        🛒 Process Sale
                      </h4>
                      <span
                        style={{
                          fontSize: '12px',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(129, 199, 132, 0.14)',
                          color: '#a5d6a7',
                          border: '1px solid rgba(129, 199, 132, 0.25)'
                        }}
                      >
                        Available: <strong>{selectedItem.quantity}</strong>
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
                      <label style={{ margin: 0, fontSize: '13px', color: '#d1d5db' }}>Quantity to Buy:</label>
                      <input
                        type="number"
                        min="1"
                        max={selectedItem.quantity}
                        value={purchaseQty}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setPurchaseQty('');
                            return;
                          }
                          const parsed = Number(raw);
                          if (!Number.isNaN(parsed)) {
                            setPurchaseQty(parsed < 0 ? 0 : Math.min(parsed, Number(selectedItem.quantity)));
                          }
                        }}
                        onBlur={() => {
                          if (!purchaseQty || Number(purchaseQty) < 1) {
                            setPurchaseQty(1);
                          }
                        }}
                        className="restock-qty-input no-spinner"
                        style={{ width: '90px', textAlign: 'center', fontWeight: '600' }}
                      />
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {[1, 5, 10].map((inc) => (
                          <button
                            key={inc}
                            type="button"
                            onClick={() =>
                              setPurchaseQty((prev) =>
                                Math.min(Number(selectedItem.quantity), Number(prev || 0) + inc)
                              )
                            }
                            style={{
                              padding: '5px 10px',
                              fontSize: '12px',
                              borderRadius: '6px',
                              border: '1px solid rgba(129, 199, 132, 0.35)',
                              backgroundColor: 'rgba(129, 199, 132, 0.1)',
                              color: '#81c784',
                              cursor: 'pointer'
                            }}
                          >
                            +{inc}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(0, 0, 0, 0.32)',
                        marginBottom: '12px',
                        fontSize: '13px'
                      }}
                    >
                      <div>
                        <span style={{ color: '#9ca3af', display: 'block', fontSize: '11px' }}>Remaining Stock</span>
                        <strong style={{ color: '#81c784' }}>
                          {Math.max(0, Number(selectedItem.quantity) - Number(purchaseQty || 0))} units
                        </strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ color: '#9ca3af', display: 'block', fontSize: '11px' }}>Total Sale</span>
                        <strong style={{ color: '#fbbf24' }}>
                          ₱{(Number(purchaseQty || 0) * Number(selectedItem.price || 0)).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-save btn-emerald-solid"
                      onClick={handleOpenSaleVerification}
                      style={{ width: '100%', fontWeight: '600', padding: '10px' }}
                    >
                      Purchase Item
                    </button>
                  </div>

                  <div className="action-buttons" style={{ marginTop: '14px' }}>
                    <button className="btn-cancel" onClick={() => setSelectedItem(null)}>Close</button>
                  </div>
                </div>
              ) : userRole === 'audit' ? (
                <div>
                  <p><strong>Brand:</strong> {selectedItem.brand}</p>
                  <p><strong>Category:</strong> {selectedItem.category}</p>
                  <p><strong>Size:</strong> {selectedItem.size || 'N/A'}</p>
                  <p><strong>Price:</strong> ₱{Number(selectedItem.price).toFixed(2)}</p>
                  <p>
                    <strong>Stock Available:</strong> {selectedItem.quantity}{' '}
                    {isItemLowStock(selectedItem) && <span style={{ color: '#ef4444', fontWeight: 600 }}>(Low Stock!)</span>}
                  </p>

                  {isItemLowStock(selectedItem) ? (
                    <div
                      style={{
                        marginTop: '18px',
                        padding: '18px',
                        borderRadius: '14px',
                        backgroundColor: '#09150d',
                        border: '1px solid rgba(74, 222, 128, 0.2)',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '10px', flexWrap: 'wrap' }}>
                        <h4 style={{ margin: 0, color: '#4ade80', fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>🚚</span>
                          <span>Request Warehouse Restock</span>
                        </h4>
                        <span
                          style={{
                            fontSize: '13px',
                            padding: '5px 12px',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(20, 83, 45, 0.35)',
                            color: '#bbf7d0',
                            border: '1px solid rgba(74, 222, 128, 0.28)',
                            fontWeight: 500
                          }}
                        >
                          Current Stock: <strong style={{ color: '#ffffff', fontWeight: 700 }}>{selectedItem.quantity}</strong>
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
                        <label style={{ margin: 0, fontSize: '14px', color: '#e5e7eb', fontWeight: 500 }}>Order Qty:</label>
                        <input
                          type="number"
                          min="1"
                          value={purchaseQty}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setPurchaseQty('');
                              return;
                            }
                            const parsed = Number(raw);
                            if (!Number.isNaN(parsed)) {
                              setPurchaseQty(parsed < 0 ? 0 : parsed);
                            }
                          }}
                          onBlur={() => {
                            if (!purchaseQty || Number(purchaseQty) < 1) {
                              setPurchaseQty(1);
                            }
                          }}
                          className="restock-qty-input no-spinner"
                          style={{
                            width: '105px',
                            height: '42px',
                            textAlign: 'center',
                            fontWeight: 700,
                            fontSize: '15px',
                            color: '#ffffff',
                            backgroundColor: '#050b07',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: '8px'
                          }}
                        />
                        <div style={{ display: 'flex', gap: '8px' }}>
                          {[10, 25, 50].map((inc) => (
                            <button
                              key={inc}
                              type="button"
                              onClick={() => setPurchaseQty((prev) => Number(prev || 0) + inc)}
                              style={{
                                height: '42px',
                                padding: '0 14px',
                                fontSize: '14px',
                                fontWeight: 600,
                                borderRadius: '8px',
                                border: '1px solid rgba(74, 222, 128, 0.25)',
                                backgroundColor: 'rgba(20, 83, 45, 0.25)',
                                color: '#4ade80',
                                cursor: 'pointer'
                              }}
                            >
                              +{inc}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div
                        style={{
                          padding: '12px 16px',
                          borderRadius: '10px',
                          backgroundColor: '#050b07',
                          border: '1px solid rgba(255, 255, 255, 0.05)',
                          marginBottom: '16px'
                        }}
                      >
                        <span style={{ color: '#9ca3af', display: 'block', fontSize: '13px', marginBottom: '2px' }}>
                          Projected Stock
                        </span>
                        <strong style={{ color: '#4ade80', fontSize: '16px', fontWeight: 700 }}>
                          {Number(selectedItem.quantity) + Number(purchaseQty || 0)} units
                        </strong>
                      </div>

                      <button
                        type="button"
                        onClick={handleOpenRestockVerification}
                        style={{
                          width: '100%',
                          fontWeight: 700,
                          fontSize: '15px',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: 'none',
                          backgroundColor: '#f59e0b',
                          color: '#ffffff',
                          cursor: 'pointer',
                          boxShadow: '0 4px 14px rgba(245, 158, 11, 0.25)'
                        }}
                      >
                        Request Restock
                      </button>
                    </div>
                  ) : (
                    <div
                      style={{
                        marginTop: '16px',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(0, 0, 0, 0.25)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        fontSize: '13px',
                        color: '#9ca3af'
                      }}
                    >
                      Item is not currently at low stock. Audit restock requests are only available for low stock items.
                    </div>
                  )}

                  <div className="action-buttons" style={{ marginTop: '14px' }}>
                    <button className="btn-cancel" onClick={() => setSelectedItem(null)}>Close</button>
                  </div>
                </div>
              ) : (
                <div>
                  <p><strong>Brand:</strong> {selectedItem.brand}</p>
                  <p><strong>Category:</strong> {selectedItem.category}</p>
                  <p><strong>Size:</strong> {selectedItem.size || 'N/A'}</p>
                  <p><strong>Price:</strong> ₱{Number(selectedItem.price).toFixed(2)}</p>
                  <p><strong>Stock Available:</strong> {selectedItem.quantity}</p>

                  <div className="action-buttons">
                    <button className="btn-cancel" onClick={() => setSelectedItem(null)}>Close</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {selectedItem && showRestockConfirmModal && (
          <div
            className="modal-overlay"
            onClick={() => !isSubmittingRestock && setShowRestockConfirmModal(false)}
            style={{ zIndex: 1100, backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
          >
            <div
              className="modal-content"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '420px',
                border: '1px solid rgba(129, 199, 132, 0.5)',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <span style={{ fontSize: '22px' }}>🔔</span>
                <h3 style={{ margin: 0, color: '#81c784' }}>Verify Restock Request</h3>
              </div>
              <p style={{ color: '#d1d5db', fontSize: '14px', marginBottom: '14px' }}>
                {userRole === 'audit'
                  ? 'This will notify Admin first. Once approved by Admin, it will go to Warehouse:'
                  : 'Please confirm the restock details below before dispatching this request to the warehouse:'}
              </p>

              <div
                style={{
                  backgroundColor: 'rgba(11, 15, 12, 0.85)',
                  border: '1px solid rgba(129, 199, 132, 0.25)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  marginBottom: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  fontSize: '14px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9ca3af' }}>Product:</span>
                  <strong style={{ color: '#f3f4f6' }}>{selectedItem.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9ca3af' }}>Restock Quantity:</span>
                  <strong style={{ color: '#81c784' }}>+{purchaseQty} unit(s)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9ca3af' }}>Stock After Delivery:</span>
                  <strong style={{ color: '#e5e7eb' }}>
                    {selectedItem.quantity} → {Number(selectedItem.quantity) + Number(purchaseQty)}
                  </strong>
                </div>
              </div>

              <div className="action-buttons" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={isSubmittingRestock}
                  onClick={() => setShowRestockConfirmModal(false)}
                >
                  Go Back
                </button>
                <button
                  type="button"
                  className="btn-save btn-emerald-solid"
                  disabled={isSubmittingRestock}
                  onClick={handleConfirmRestockRequest}
                >
                  {isSubmittingRestock ? 'Sending...' : 'Confirm & Send Request'}
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedItem && showSaleConfirmModal && (
          <div
            className="modal-overlay"
            onClick={() => !isSubmittingSale && setShowSaleConfirmModal(false)}
            style={{ zIndex: 1100, backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
          >
            <div
              className="modal-content"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '420px',
                border: '1px solid rgba(129, 199, 132, 0.5)',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <span style={{ fontSize: '22px' }}>🔔</span>
                <h3 style={{ margin: 0, color: '#81c784' }}>Verify Customer Sale</h3>
              </div>
              <p style={{ color: '#d1d5db', fontSize: '14px', marginBottom: '14px' }}>
                Please confirm the sale details below before recording this transaction:
              </p>

              <div
                style={{
                  backgroundColor: 'rgba(11, 15, 12, 0.85)',
                  border: '1px solid rgba(129, 199, 132, 0.25)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  marginBottom: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  fontSize: '14px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9ca3af' }}>Product:</span>
                  <strong style={{ color: '#f3f4f6' }}>{selectedItem.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9ca3af' }}>Quantity to Buy:</span>
                  <strong style={{ color: '#81c784' }}>{purchaseQty} unit(s)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9ca3af' }}>Remaining Stock:</span>
                  <strong style={{ color: '#e5e7eb' }}>
                    {selectedItem.quantity} → {Math.max(0, Number(selectedItem.quantity) - Number(purchaseQty))}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '8px' }}>
                  <span style={{ color: '#9ca3af' }}>Total Sale Amount:</span>
                  <strong style={{ color: '#fbbf24' }}>
                    ₱{(Number(purchaseQty) * Number(selectedItem.price)).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              <div className="action-buttons" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={isSubmittingSale}
                  onClick={() => setShowSaleConfirmModal(false)}
                >
                  Go Back
                </button>
                <button
                  type="button"
                  className="btn-save btn-emerald-solid"
                  disabled={isSubmittingSale}
                  onClick={handleConfirmCustomerPurchase}
                >
                  {isSubmittingSale ? 'Processing...' : 'Confirm & Complete Sale'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default App;