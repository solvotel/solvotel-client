'use client';
import { Box, Breadcrumbs, Link, Typography, Grid } from '@mui/material';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';

import {
  GetDataList,
  CreateNewData,
  UpdateData,
  DeleteData,
  GetSingleData,
} from '@/utils/ApiFunctions';
import { useAuth } from '@/context';
import { Loader } from '@/component/common';
import { useState } from 'react';
import { GetCurrentTime } from '@/utils/Timefetcher';
import { GetTodaysDate, isDateInRange } from '@/utils/DateFetcher';
import { ErrorToast, SuccessToast } from '@/utils/GenerateToast';
import {
  CreateNewOrder,
  CreateOrderInvoice,
  DeleteDialog,
  KOTPrintDialog,
  OrderTable,
  TableGrid,
  TransferOrder,
} from '@/component/tableOrderComp';
import { CheckUserPermission } from '@/utils/UserPermissions';
import { generateKOTChanges } from '@/utils/generateKOTChanges';
import ViewTableOrder from '@/component/tableOrderComp/ViewTableOrder';

const generateNextOrderNo = (orders) => {
  if (!orders || orders.length === 0) {
    return 'ODR-1';
  }

  const numbers = orders
    .map((inv) => parseInt(inv.order_id?.replace('ODR-', ''), 10))
    .filter((n) => !isNaN(n));

  const maxNumber = Math.max(...numbers);

  return `ODR-${maxNumber + 1}`;
};

const getRoomNo = (order) =>
  order?.room_no ||
  order?.room_booking?.room_no ||
  order?.temp_room_no?.split('|')[1] ||
  null;

const TableOrdersPage = () => {
  const { auth } = useAuth();
  const permissions = CheckUserPermission(auth?.user?.permissions);
  const todaysDate = GetTodaysDate().dateString;
  const tables = GetDataList({ auth, endPoint: 'tables' });
  const orders = GetDataList({ auth, endPoint: 'table-orders' });
  const menuItems = GetDataList({
    auth,
    endPoint: 'restaurant-menus',
  });
  const bookings = GetDataList({
    auth,
    endPoint: 'room-bookings',
  });
  const paymentMethods = GetDataList({
    auth,
    endPoint: 'payment-methods',
  });
  const invoices = GetDataList({
    auth,
    endPoint: 'restaurant-invoices',
  });
  const profileData = GetSingleData({
    auth,
    endPoint: 'hotels',
    id: auth?.user?.hotel_id,
  });

  const today = todaysDate; // YYYY-MM-DD

  const activeRooms =
    bookings?.flatMap((bk) => {
      if (
        bk.booking_status === 'Cancelled' ||
        bk.booking_status === 'Blocked'
      ) {
        return [];
      }

      return (
        bk.room_tokens
          ?.filter((token) => {
            return (
              token.checked_in === true &&
              token.checked_out !== true &&
              isDateInRange(today, token.in_date, token.out_date)
            );
          })
          ?.map((token) => ({
            booking_id: bk.documentId,
            room_no: token.room,
            booking: bk,
          })) || []
      );
    }) || [];

  const [viewOpen, setViewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);

  // Create/Edit dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    food_items: [],
    hotel_id: auth?.user?.hotel_id || '',
    kot_notes: '',
  });
  const [editing, setEditing] = useState(false);
  const [selectedItem, setSelectedItem] = useState();

  // room transfer/invoice state
  const [transferOpen, setTransferOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState('');

  const [selectedKot, setSelectedKot] = useState(null);
  const [kotOpen, setKotOpen] = useState(false);

  const handleTransferOrder = (order) => {
    setSelectedRow(order);
    setTransferOpen(true);
  };
  const handleOrderInvoice = (order) => {
    setSelectedRow(order);
    setInvoiceOpen(true);
  };

  // handle edit
  const handleEdit = (order) => {
    setEditing(true);
    setFormData({ ...order, table: order.table?.documentId, kot_notes: '' });
    setFormOpen(true);
  };

  // handle create
  const handleCreate = (tableId) => {
    setEditing(false);
    setFormData({
      food_items: [],
      hotel_id: auth?.user?.hotel_id || '',
      table: tableId,
      kot_notes: '',
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!editing && !formData.food_items?.length) {
      ErrorToast('Please add at least one item to the order');
      return;
    }

    const cleanedItems = formData.food_items.map(
      ({ id, documentId, ...r }) => r,
    );
    const cleanedKots = formData.kots?.map((kot) => {
      return kot.documentId;
    });
    const { kot_notes: kotNotes, ...orderFormData } = formData;
    const finalData = {
      ...orderFormData,
      food_items: cleanedItems,
      kots: cleanedKots,
    };

    if (editing) {
      // Get previous order data
      const prevOrder = orders.find(
        (o) => o.documentId === formData.documentId,
      );
      const prevItems = prevOrder?.food_items || [];

      // 1️⃣ Compare differences
      const changes = generateKOTChanges(prevItems, cleanedItems);

      const { id, documentId, updatedAt, createdAt, ...cleansedData } =
        finalData;

      // 2️⃣ Update the order
      await UpdateData({
        auth,
        endPoint: 'table-orders',
        id: formData.documentId,
        payload: {
          data: {
            ...cleansedData,
            user_updated: auth?.user?.username,
          },
        },
      });

      // 3️⃣ If there are changes, create a new KOT
      if (changes.length > 0) {
        const kotNumber = (prevOrder.kots?.length || 0) + 1;
        const roomNo = getRoomNo(prevOrder);
        const tableNo =
          prevOrder.table_no ||
          tables?.find((t) => t.documentId === prevOrder.table)?.table_no ||
          null;

        const res = await CreateNewData({
          auth,
          endPoint: 'kots',
          payload: {
            data: {
              kot_number: kotNumber,
              type: 'update', // overall KOT type
              items: changes, // each item has its own type (+ or cancel)
              table_order: prevOrder.documentId,
              table_no: tableNo,
              kot_notes: kotNotes || '',
            },
          },
        });

        // 4️⃣ Open print dialog for latest KOT
        setSelectedKot({
          kot_number: kotNumber,
          items: changes,
          type: 'update',
          room_no: roomNo,
          table_no: tableNo,
          kot_notes: kotNotes || '',
          table_order: prevOrder,
          updatedAt: res.data?.data?.updatedAt || new Date().toISOString(),
        });
        setKotOpen(true);
      }

      SuccessToast('Order updated successfully');
    } else {
      // New order creation
      const newOrderNo = generateNextOrderNo(orders);
      const time = GetCurrentTime();
      const orderRes = await CreateNewData({
        auth,
        endPoint: 'table-orders',
        payload: {
          data: {
            ...finalData,
            order_id: newOrderNo,
            date: todaysDate,
            time,
            user_created: auth?.user?.username,
          },
        },
      });

      const newOrderId = orderRes.data?.data?.documentId;

      const tableNo =
        formData.table_no ||
        tables?.find((t) => t.documentId === formData.table)?.table_no ||
        null;
      const roomNo = getRoomNo(formData);

      const res = await CreateNewData({
        auth,
        endPoint: 'kots',
        payload: {
          data: {
            kot_number: 1,
            type: 'new',
            items: cleanedItems.map((i) => ({
              name: i.item,
              qty: `+${i.qty}`,
              type: 'new',
            })),
            table_order: newOrderId,
            table_no: tableNo,
            kot_notes: kotNotes || '',
          },
        },
      });

      // Print the first KOT
      setSelectedKot({
        kot_number: 1,
        type: 'new',
        items: cleanedItems.map((i) => ({
          name: i.item,
          qty: `+${i.qty}`,
        })),
        room_no: roomNo,
        table_no:
          tables?.find((t) => t.documentId === formData.table)?.table_no ||
          null,
        table_order: {
          documentId: newOrderId,
          table: formData.table,
          temp_room_no: formData.temp_room_no,
          room_no: roomNo,
        },
        kot_notes: kotNotes || '',
        updatedAt: res.data?.data?.updatedAt || new Date().toISOString(),
      });
      setKotOpen(true);

      SuccessToast('Order created successfully');
    }

    setFormOpen(false);
  };

  const handleConfirmDelete = async () => {
    await DeleteData({
      auth,
      endPoint: 'table-orders',
      id: selectedRow.documentId,
    });
    SuccessToast('Invoice deleted successfully');
    setDeleteOpen(false);
    setSelectedRow(null);
  };

  if (!tables || !orders || !paymentMethods || !invoices || !profileData)
    return <Loader />;

  return (
    <>
      {/* Breadcrumb Header */}
      <Box sx={{ px: 3, py: 2, backgroundColor: '#f5f5f5' }}>
        <Breadcrumbs
          separator={<NavigateNextIcon fontSize="small" />}
          aria-label="breadcrumb"
        >
          <Link underline="hover" color="inherit" href="/dashboard">
            Dashboard
          </Link>
          <Typography color="text.primary">Table Orders</Typography>
        </Breadcrumbs>
      </Box>

      <Box sx={{ p: 3 }}>
        <Grid container spacing={3}>
          {/* Left Side - Table Cards */}
          <Grid size={{ xs: 12, md: 6 }}>
            <TableGrid
              tables={tables}
              orders={orders}
              handleCreate={handleCreate}
              handleTransferOrder={handleTransferOrder}
              handleOrderInvoice={handleOrderInvoice}
              handleEdit={handleEdit}
              permissions={permissions}
              setKotOpen={setKotOpen}
              setSelectedKot={setSelectedKot}
              setViewOpen={setViewOpen}
              setSelectedRow={setSelectedRow}
            />
          </Grid>

          {/* Right Side - Orders Table */}
          <Grid size={{ xs: 12, md: 6 }}>
            <OrderTable
              orders={orders}
              handleEdit={handleEdit}
              setSelectedRow={setSelectedRow}
              setDeleteOpen={setDeleteOpen}
              permissions={permissions}
            />
          </Grid>
        </Grid>
      </Box>

      {/* create Invoice */}
      <ViewTableOrder
        open={viewOpen}
        setOpen={setViewOpen}
        selectedRow={selectedRow}
        setSelectedRow={setSelectedRow}
        profileData={profileData}
      />
      {/* Delete Confirmation Dialog */}
      <DeleteDialog
        deleteOpen={deleteOpen}
        setDeleteOpen={setDeleteOpen}
        handleConfirmDelete={handleConfirmDelete}
        selectedRow={selectedRow}
        setSelectedRow={setSelectedRow}
      />

      {/* Create/Edit Dialog */}
      <CreateNewOrder
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        editing={editing}
        formData={formData}
        setFormData={setFormData}
        tables={tables}
        menuItems={menuItems}
        selectedItem={selectedItem}
        setSelectedItem={setSelectedItem}
        handleSave={handleSave}
        activeRooms={activeRooms}
      />

      {/* Transfer Dialog */}
      <TransferOrder
        auth={auth}
        transferOpen={transferOpen}
        setTransferOpen={setTransferOpen}
        selectedRow={selectedRow}
        setSelectedRow={setSelectedRow}
        activeRooms={activeRooms}
        selectedBooking={selectedBooking}
        setSelectedBooking={setSelectedBooking}
        selectedRoom={selectedRoom}
        setSelectedRoom={setSelectedRoom}
        bookings={bookings}
      />

      {/* create Invoice */}
      <CreateOrderInvoice
        auth={auth}
        invoiceOpen={invoiceOpen}
        setInvoiceOpen={setInvoiceOpen}
        selectedRow={selectedRow}
        setSelectedRow={setSelectedRow}
        invoices={invoices}
        paymentMethods={paymentMethods}
        profileData={profileData}
      />

      {/* KOT Print Dialog */}
      <KOTPrintDialog
        open={kotOpen}
        setOpen={setKotOpen}
        selectedKot={selectedKot}
        setSelectedKot={setSelectedKot}
      />
    </>
  );
};

export default TableOrdersPage;
