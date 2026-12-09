import { getSocket } from "./socket";

const createEvent =
  (event: string) =>
  (payload: any, off: boolean = false) => {
    const socket = getSocket();
    if (!socket) {
      console.log("Socket is not connected");
      return;
    }
    if (off) {
      socket.off(event, payload);
    } else if (typeof payload == "function") {
      socket.on(event, payload);
    } else {
      socket.emit(event, payload);
    }
  };
export const testSocket = createEvent("testSocket");
export const updateProfile = createEvent("updateProfile");
export const getContacts = createEvent("getContacts");
export const newConversation = createEvent("newConversation");
export const getConversations = createEvent("getConversations");
export const newMessage = createEvent("newMessage");
export const getMessages = createEvent("getMessages");

export const searchUserByEmail = createEvent("searchUserByEmail");
export const sendFriendRequest = createEvent("sendFriendRequest");
export const respondFriendRequest = createEvent("respondFriendRequest");
export const getFriendRequests = createEvent("getFriendRequests");
export const getFriendStatus = createEvent("getFriendStatus");
export const friendRequestReceived = createEvent("friendRequestReceived");
export const friendStatusChanged = createEvent("friendStatusChanged");
export const getFriends = createEvent("getFriends");
export const searchFriendByEmail = createEvent("searchFriendByEmail");

export const getConversationInfo = createEvent("getConversationInfo");
export const removeMember = createEvent("removeMember");
export const setAdmin = createEvent("setAdmin");
export const leaveGroup = createEvent("leaveGroup");
export const conversationUpdated = createEvent("conversationUpdated");
export const removedFromConversation = createEvent("removedFromConversation");
export const addMembers = createEvent("addMembers");
export const addedToConversation = createEvent("addedToConversation");

export const deleteMessage = createEvent("deleteMessage");
export const messageDeleted = createEvent("messageDeleted");
export const unfriend = createEvent("unfriend");