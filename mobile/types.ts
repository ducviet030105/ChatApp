import type { Href } from "expo-router";
import React, { ReactNode } from "react";
import {
  StyleProp,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  TouchableOpacityProps,
  ViewStyle,
} from "react-native";

export type TypoProps = {
  size?: number;
  color?: string;
  fontWeight?: TextStyle["fontWeight"];
  children: any | null;
  style?: StyleProp<TextStyle>;
  textProps?: TextProps;
};

export interface UserProps {
  email: string;
  name: string;
  avatar?: string | null;
  id: string;
}
export interface UserDataProps {
  name: string;
  email: string;
  avatar?: any;
}

export interface InputProps extends TextInputProps {
  icon?: React.ReactNode;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  rightIcon?: React.ReactNode;
  // inputRef?: React.RefObject<TextInput | null>;
}
export interface DecodedTokenProps {
  user: UserProps;
  exp: number;
  iat: number;
}

export type AuthContextProps = {
  token: string | null;
  user: UserProps | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    name: string,
    avatar?: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  updateToken: (token: string) => Promise<void>;
};

export type ScreenWrapperProps = {
  style?: ViewStyle;
  children: React.ReactNode;
  isModal?: boolean;
  showPattern?: boolean;
  bgOpacity?: number;
};

export type ResponseProps = {
  success: boolean;
  data?: any;
  message?: string;
};

export interface ButtonProps extends TouchableOpacityProps {
  style?: ViewStyle;
  onPress?: () => void;
  loading?: boolean;
  children: React.ReactNode;
}

export type BackButtonProps = {
  style?: ViewStyle;
  color?: string;
  iconSize?: number;
};

export type AvatarProps = {
  size?: number;
  uri: string | null;
  style?: ViewStyle;
  isGroup?: boolean;
};

export type HeaderProps = {
  title?: string;
  style?: StyleProp<ViewStyle>;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  titleStyle?: StyleProp<TextStyle>;
};
export type ConversationListItemProps = {
  item: ConversationProps;
  showDivider: boolean;
  isGroup?: boolean;
  router: {
    push: (href: Href) => void;
    back: () => void;
  };
};
export type ConversationProps = {
  _id: string;
  type: "direct" | "group";
  avatar: string | null;
  participants: {
    _id: string;
    name: string;
    avatar: string;
    email: string;
  }[];
  name?: string;
  lastMessage?: {
    _id: string;
    content: string;
    senderId: string;
    type: "text" | "image" | "file";
    attachment?: string;
    createdAt: string;
  };
  createdAt: string;
  updatedAt: string;
};

export type MessageProps = {
  id: string;
  sender: {
    id: string;
    name: string;
    avatar: string | null;
  };
  content: string;
  attachment?: string | null;
  isMe?: boolean;
  deleted?: boolean;
  createdAt: string;
};
export type Friends = {
  id: string;
  name: string;
  avatar?: string;
  email?: string;
};
export interface Found extends Friends {
  status: "seft" | "none" | "friend" | "sent" | "received";
  requestId?: string;
}
export type Request = {
  requestId: string;
  user: Friends;
};
export type EmptyProps = {
  icon: ReactNode;
  title: string;
  desc: string;
};
export type PillProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  variant?: "solid" | "ghost";
};
export type MessageBubble = {
  item: MessageProps;
  isMine: boolean;
  isGroup: boolean;
  isFirst: boolean;
  isLast: boolean;
  onImagePress?: (url: string) => void;
  onLongPress?: () => void;
};
export type UploadFileProps = {
  uri: string;
  name?: string;
  mimeType?: string | null;
};
export type ConversationInfo = {
  id: string;
  type: "direct" | "group";
  name?: string;
  avatar?: string;
  createdBy: string;
  admins: string[];
  participants: UserProps[];
  images: {
    id: string;
    url: string;
  }[];
};
export type ResourceType = "image" | "video" | "raw";
export type Role = "leader" | "admin" | "member";