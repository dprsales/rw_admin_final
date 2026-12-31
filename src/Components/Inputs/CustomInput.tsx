import { styled } from '@mui/material/styles';
import InputBase, { InputBaseProps } from '@mui/material/InputBase';
import { ReactNode } from 'react';
import React from 'react';
import { tokens } from '../../Theme/tokens';

interface CustomInputProps extends InputBaseProps {
  endAdornment?: ReactNode;
}

const CustomInputWrapper = styled(InputBase)(({ theme }) => ({
  'label + &': {
    marginTop: 0, // the label sits above and brings its own gap
  },
  '& .MuiInputBase-input': {
    position: 'relative',
    backgroundColor: tokens.fieldWell,
    border: `1px solid ${tokens.fieldBorder}`,
    borderRadius: "10px",
    fontSize: 14,
    padding: '8px 12px',
    transition: theme.transitions.create(['border-color', 'box-shadow']),
    '&:hover:not(:focus)': { borderColor: tokens.fieldBorderHover },
    '&:focus': {
      borderColor: tokens.gold,
      boxShadow: `0 0 0 3px ${tokens.goldSoft}`,
      backgroundColor: tokens.fieldWell,
    },
  },
  '& .MuiInputAdornment-positionEnd': {
    marginLeft: theme.spacing(1),
    position: 'absolute',
    right: "8px",
    fontSize : '14px',
  },
}));

const CustomInput = React.forwardRef<HTMLElement, CustomInputProps>(
  ({ endAdornment, autoComplete = "off", ...other }, ref) => (
    <CustomInputWrapper
      ref={ref}
      {...other}
      autoComplete={autoComplete}
      endAdornment={endAdornment}
    />
  )
);

CustomInput.displayName = "CustomInput";

export default CustomInput;
