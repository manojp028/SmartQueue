import QueueService from '../services/QueueService.js';

export const createQueue = async (req, res, next) => {
  try {
    const queue = await QueueService.createQueue(req.body, req.user._id);
    res.status(201).json({
      success: true,
      data: queue
    });
  } catch (error) {
    next(error);
  }
};

export const getQueues = async (req, res, next) => {
  try {
    const queues = await QueueService.getQueues();
    res.status(200).json({
      success: true,
      data: queues
    });
  } catch (error) {
    next(error);
  }
};

export const getQueueById = async (req, res, next) => {
  try {
    const queue = await QueueService.getQueueById(req.params.id);
    res.status(200).json({
      success: true,
      data: queue
    });
  } catch (error) {
    next(error);
  }
};

export const updateQueue = async (req, res, next) => {
  try {
    const queue = await QueueService.updateQueue(req.params.id, req.body, req.user._id);
    res.status(200).json({
      success: true,
      data: queue
    });
  } catch (error) {
    next(error);
  }
};

export const deleteQueue = async (req, res, next) => {
  try {
    await QueueService.deleteQueue(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Queue deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
