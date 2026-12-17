'use client';
import { GetCustomDate } from '@/utils/DateFetcher';
import {
  Divider,
  styled,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

import React from 'react';

const CustomTableCell = styled(TableCell)`
  border: 0px solid white;
  padding: 1px;
  font-size: 12px;
`;

// forwardRef is required for react-to-print
const FoodSummaryPrint = React.forwardRef((props, ref) => {
  const { orderData, profile, size } = props;

  const orderGroups = Array.isArray(orderData)
    ? orderData
    : orderData?.food_items
      ? [orderData]
      : [];
  const foodRows = orderGroups.flatMap((group) =>
    (group?.items || group?.food_items || []).map((item) => ({
      ...item,
      room_no: group?.room_no,
      type: group?.type,
    })),
  );
  const getItemTax = (item) =>
    ((Number(item?.rate) || 0) *
      (Number(item?.qty) || 0) *
      (Number(item?.gst) || 0)) /
    100;
  const getItemAmount = (item) =>
    Number(item?.amount) ||
    (Number(item?.rate) || 0) * (Number(item?.qty) || 0) + getItemTax(item);
  const groupedFoodRows = foodRows.reduce((groups, item) => {
    const existingIndex = groups.findIndex(
      (group) =>
        group.item === item.item &&
        Number(group.rate) === Number(item.rate) &&
        Number(group.gst) === Number(item.gst),
    );

    if (existingIndex === -1) {
      groups.push({
        ...item,
        qty: Number(item.qty) || 0,
        amount: getItemAmount(item),
      });
    } else {
      const existingItem = groups[existingIndex];
      groups[existingIndex] = {
        ...existingItem,
        qty: (Number(existingItem.qty) || 0) + (Number(item.qty) || 0),
        amount: existingItem.amount + getItemAmount(item),
      };
    }

    return groups;
  }, []);
  const totalAmount = orderGroups.reduce(
    (sum, group) =>
      sum +
      (Number.isFinite(Number(group?.total_amount))
        ? Number(group.total_amount)
        : (group?.items || group?.food_items || []).reduce(
            (itemSum, item) =>
              itemSum +
              (Number(item?.amount) ||
                (Number(item?.rate) || 0) * (Number(item?.qty) || 0) +
                  getItemTax(item)),
            0,
          )),
    0,
  );
  const tax = orderGroups.reduce(
    (sum, group) =>
      sum +
      (Number.isFinite(Number(group?.total_gst))
        ? Number(group.total_gst)
        : (group?.items || group?.food_items || []).reduce(
            (itemSum, item) => itemSum + getItemTax(item),
            0,
          )),
    0,
  );
  const subtotal = totalAmount - tax;
  const payable = totalAmount;

  return (
    <div
      ref={ref}
      style={{
        width: size, // "58mm" or "80mm"
        fontFamily: 'monospace',
        fontSize: '12px',
        padding: '5px',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <h3>ORDER SUMMARY</h3>
        <Divider sx={{ my: 1 }} />
        <h2 style={{ margin: 0, fontWeight: 'bold' }}>{profile?.res_name}</h2>
        <p style={{ margin: 0 }}>
          {profile?.res_address_line1}, {profile?.res_address_line2}
        </p>
        <p style={{ margin: 0 }}>
          {profile?.res_district}, {profile?.res_state}, {profile?.res_pincode}
        </p>
        <p style={{ margin: 0 }}>
          Phone: {profile?.res_mobile}{' '}
          {profile?.res_alt_mobile && ` | ${profile.res_alt_mobile}`}
        </p>
        {profile?.res_gst_no && (
          <p style={{ margin: 0 }}>GST: {profile?.res_gst_no}</p>
        )}
        {profile?.res_ffsai_no && (
          <p style={{ margin: 0 }}>FSSAI No: {profile?.res_ffsai_no}</p>
        )}
      </div>
      {/* <Divider sx={{ my: 1 }} /> */}

      {/* {orderData?.date && (
        <p>
          Date: {GetCustomDate(orderData.date)}
          {orderData?.time && ` | Time: ${orderData.time}`}
        </p>
      )} */}

      <Divider sx={{ my: 1 }} />

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <CustomTableCell
                sx={{ fontWeight: 600, textAlign: 'left !important' }}
              >
                Item
              </CustomTableCell>
              <CustomTableCell align="right" sx={{ fontWeight: 600 }}>
                Qty
              </CustomTableCell>
              <CustomTableCell align="right" sx={{ fontWeight: 600 }}>
                Rate
              </CustomTableCell>
              <CustomTableCell align="right" sx={{ fontWeight: 600 }}>
                Amt
              </CustomTableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {groupedFoodRows.map((item, index) => (
              <TableRow key={index}>
                <CustomTableCell sx={{ textAlign: 'left !important' }}>
                  {item.item}
                  {/* {(item.room_no || item.type) && (
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ fontSize: 9 }}
                    >
                      {[item.room_no && `Room ${item.room_no}`, item.type]
                        .filter(Boolean)
                        .join(' | ')}
                    </Typography>
                  )} */}

                  {item?.gst > 0 && (
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ fontSize: 9 }}
                    >
                      SGST: {item?.gst / 2}%, CGST: {item?.gst / 2}%
                    </Typography>
                  )}
                </CustomTableCell>

                <CustomTableCell align="right">{item.qty}</CustomTableCell>
                <CustomTableCell align="right">{item.rate}</CustomTableCell>
                <CustomTableCell align="right">
                  {getItemAmount(item).toFixed(2)}
                </CustomTableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Divider sx={{ my: 1 }} />

      <div style={{ textAlign: 'right' }}>
        <p>Subtotal (Rate): ₹{subtotal.toFixed(2)}</p>
        <p>SGST (2.5%): ₹{(tax / 2)?.toFixed(2)}</p>
        <p>CGST (2.5%): ₹{(tax / 2)?.toFixed(2)}</p>
        <p style={{ fontWeight: 'bold' }}>Total: ₹{payable?.toFixed(2)}</p>
      </div>
      <div style={{ height: '3em' }} />
    </div>
  );
});

FoodSummaryPrint.displayName = 'FoodSummaryPrint'; // 👈 required

export { FoodSummaryPrint };
