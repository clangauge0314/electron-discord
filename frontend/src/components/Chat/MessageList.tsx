import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useMessageStore } from '../../store/messageStore';
import { useChannelStore } from '../../store/channelStore';
import MessageItem from './MessageItem';

const MessageList = () => {
  const { messages, isLoading, isLoadingMore, hasMoreMessages, fetchMoreMessages } = useMessageStore();
  const { selectedTextChannelId } = useChannelStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const [previousScrollHeight, setPreviousScrollHeight] = useState(0);

  useEffect(() => {
    const container = document.getElementById('message-scroll-container');
    if (container) {
      scrollContainerRef.current = container as HTMLDivElement;
    }
  }, []);

  useEffect(() => {
    if (shouldScrollToBottom && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, shouldScrollToBottom]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 50;
      setShouldScrollToBottom(isNearBottom);

      if (scrollTop < 100 && hasMoreMessages && !isLoadingMore && selectedTextChannelId) {
        const currentScrollHeight = scrollHeight;
        setPreviousScrollHeight(currentScrollHeight);
        fetchMoreMessages(selectedTextChannelId);
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasMoreMessages, isLoadingMore, selectedTextChannelId, fetchMoreMessages]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || previousScrollHeight === 0) return;

    if (isLoadingMore === false && previousScrollHeight > 0) {
      const newScrollHeight = container.scrollHeight;
      const scrollDifference = newScrollHeight - previousScrollHeight;
      container.scrollTop = scrollDifference;
      setPreviousScrollHeight(0);
    }
  }, [isLoadingMore, previousScrollHeight]);

  useEffect(() => {
    if (selectedTextChannelId && messagesEndRef.current) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
        setShouldScrollToBottom(true);
      }, 100);
    }
  }, [selectedTextChannelId]);

  if (!selectedTextChannelId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-[#96989D] text-sm">채널을 선택해주세요</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-6 h-6 border-2 border-[#3C3F44] border-t-[#5865F2] rounded-full animate-spin" />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-[#96989D] text-sm">메시지가 없습니다. 첫 메시지를 보내보세요!</p>
      </div>
    );
  }

  const uniqueMessages = Array.from(
    new Map(messages.map(msg => [msg.id, msg])).values()
  );

  return (
    <div className="flex flex-col gap-1">
      {isLoadingMore && (
        <div className="flex items-center justify-center py-2">
          <div className="w-4 h-4 border-2 border-[#3C3F44] border-t-[#5865F2] rounded-full animate-spin" />
        </div>
      )}
      {uniqueMessages.map((message, index) => (
        <motion.div
          key={message.id}
        >
          <MessageItem message={message} />
        </motion.div>
      ))}
      <div ref={messagesEndRef} />
    </div>
  );
};

export default MessageList;
